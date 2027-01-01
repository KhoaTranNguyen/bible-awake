import crypto from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  CognitoIdentityProviderClient,
  ListUsersCommand,
  AdminDeleteUserCommand,
} from '@aws-sdk/client-cognito-identity-provider';
import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { CloudFrontClient, CreateInvalidationCommand } from '@aws-sdk/client-cloudfront';
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  ScanCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const cognito = new CognitoIdentityProviderClient({});
const s3 = new S3Client({});
const cf = new CloudFrontClient({});

const TEAM_TABLE = process.env.TEAM_TABLE;
const STAGES_TABLE = process.env.STAGES_TABLE;
const LESSONS_TABLE = process.env.LESSONS_TABLE;
const PROGRESS_TABLE = process.env.PROGRESS_TABLE;
const USER_POOL_ID = process.env.USER_POOL_ID || '';
const INITIAL_ADMIN_EMAIL = (process.env.INITIAL_ADMIN_EMAIL || '').toLowerCase();
const WEB_BUCKET = process.env.WEB_BUCKET || '';
const CLOUDFRONT_DISTRIBUTION_ID = process.env.CLOUDFRONT_DISTRIBUTION_ID || '';

function escapeHtmlAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function syncIndexHtmlMeta(config) {
  if (!WEB_BUCKET) return;
  try {
    const eyebrow = typeof config?.eyebrow === 'string' ? config.eyebrow.trim() : '';
    const fullTitle = eyebrow ? `BibleAwake Tân Phú — ${eyebrow}` : 'BibleAwake Tân Phú';
    const desc =
      (typeof config?.subhead === 'string' && config.subhead.trim()) ||
      (typeof config?.headline === 'string' && config.headline.trim()) ||
      'Học Kinh Thánh mỗi ngày, nhẹ nhàng và sâu sắc.';

    const safeTitle = escapeHtmlAttr(fullTitle);
    const safeDesc = escapeHtmlAttr(desc);

    const titleTag = `<title>${safeTitle}</title>`;
    const metaReplacements = [
      {
        re: /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
        tag: `<meta name="description" content="${safeDesc}" />`,
      },
      {
        re: /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
        tag: `<meta property="og:title" content="${safeTitle}" />`,
      },
      {
        re: /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
        tag: `<meta property="og:description" content="${safeDesc}" />`,
      },
    ];

    const MAX_ATTEMPTS = 3;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      const obj = await s3.send(new GetObjectCommand({ Bucket: WEB_BUCKET, Key: 'index.html' }));
      let html = await obj.Body.transformToString('utf-8');

      html = /<title>[\s\S]*?<\/title>/i.test(html)
        ? html.replace(/<title>[\s\S]*?<\/title>/i, () => titleTag)
        : html.replace('</head>', () => `    ${titleTag}\n  </head>`);

      for (const { re, tag } of metaReplacements) {
        html = re.test(html)
          ? html.replace(re, () => tag)
          : html.replace('</head>', () => `    ${tag}\n  </head>`);
      }

      try {
        await s3.send(
          new PutObjectCommand({
            Bucket: WEB_BUCKET,
            Key: 'index.html',
            Body: html,
            ContentType: 'text/html; charset=utf-8',
            CacheControl: 'no-cache, no-store, must-revalidate',
            ...(obj.ETag ? { IfMatch: obj.ETag } : {}),
          }),
        );
        break;
      } catch (putErr) {
        const isPreconditionFailed =
          putErr?.name === 'PreconditionFailed' ||
          putErr?.Code === 'PreconditionFailed' ||
          putErr?.$metadata?.httpStatusCode === 412;
        if (isPreconditionFailed && attempt < MAX_ATTEMPTS - 1) {
          continue;
        }
        throw putErr;
      }
    }

    if (CLOUDFRONT_DISTRIBUTION_ID) {
      await cf.send(
        new CreateInvalidationCommand({
          DistributionId: CLOUDFRONT_DISTRIBUTION_ID,
          InvalidationBatch: {
            CallerReference: `landing-${crypto.randomUUID()}`,
            Paths: {
              Quantity: 2,
              Items: ['/index.html', '/'],
            },
          },
        }),
      );
    }
  } catch (err) {
    console.warn('syncIndexHtmlMeta failed:', err);
  }
}

const ADMIN_PERMS = {
  canAddLessons: true,
  canEditInfoAndSchedule: true,
  canEditVideo: true,
  canEditQuestions: true,
  canViewLearners: true,
};

const DEFAULT_MOD_PERMS = {
  canAddLessons: false,
  canEditInfoAndSchedule: false,
  canEditVideo: false,
  canEditQuestions: true,
  canViewLearners: false,
};

const ALLOWED_OUTFITS = new Set(['sage', 'bronze', 'indigo', 'linen']);
const ALLOWED_PERM_KEYS = [
  'canAddLessons',
  'canEditInfoAndSchedule',
  'canEditVideo',
  'canEditQuestions',
  'canViewLearners',
];

function json(statusCode, body) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
  };
}

function getEmail(event) {
  const claim = event?.requestContext?.authorizer?.jwt?.claims?.email;
  return typeof claim === 'string' ? claim.trim().toLowerCase() : '';
}

function safeDecodeParam(raw) {
  try {
    return decodeURIComponent(raw || '');
  } catch {
    return null;
  }
}

async function scanAll(params) {
  const items = [];
  let ExclusiveStartKey;
  do {
    const res = await ddb.send(new ScanCommand({ ...params, ExclusiveStartKey }));
    if (res.Items) items.push(...res.Items);
    ExclusiveStartKey = res.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items;
}

async function queryAll(params) {
  const items = [];
  let ExclusiveStartKey;
  do {
    const res = await ddb.send(new QueryCommand({ ...params, ExclusiveStartKey }));
    if (res.Items) items.push(...res.Items);
    ExclusiveStartKey = res.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items;
}

function parseBody(event) {
  if (!event?.body) return {};
  try {
    const parsed = JSON.parse(event.body);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function todayIso() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function getNameClaim(event, email) {
  const claim = event?.requestContext?.authorizer?.jwt?.claims?.name;
  if (typeof claim === 'string' && claim.trim()) return claim.trim();
  return email ? email.split('@')[0] : 'Admin';
}

function buildUpdateExpression(
  fields,
  { bumpVersion = true, baseCondition = '', expectedVersion, removeFields = [], extraNames = {}, extraValues = {} } = {},
) {
  const names = { ...extraNames };
  const values = { ...extraValues };
  const setClauses = [];
  let idx = 0;
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined) continue;
    const nk = `#f${idx}`;
    const vk = `:v${idx}`;
    names[nk] = k;
    values[vk] = v;
    setClauses.push(`${nk} = ${vk}`);
    idx += 1;
  }
  const hasVerCheck =
    typeof expectedVersion === 'number' && Number.isInteger(expectedVersion) && expectedVersion >= 0;
  if (bumpVersion || hasVerCheck) {
    names['#__ver'] = 'version';
  }
  if (bumpVersion) {
    values[':__zero'] = 0;
    values[':__one'] = 1;
    setClauses.push('#__ver = if_not_exists(#__ver, :__zero) + :__one');
  }
  const removeClauses = [];
  for (const rk of removeFields) {
    if (!rk) continue;
    const existingEntry = Object.entries(names).find(([, attr]) => attr === rk);
    if (existingEntry) {
      removeClauses.push(existingEntry[0]);
    } else {
      const rnk = rk === 'ownerEmail' ? '#ownerEmail' : `#r${idx}`;
      names[rnk] = rk;
      removeClauses.push(rnk);
      idx += 1;
    }
  }
  const condParts = [];
  if (baseCondition) condParts.push(`(${baseCondition})`);
  if (hasVerCheck) {
    values[':__ev'] = expectedVersion;
    if (expectedVersion === 0) {
      condParts.push('(attribute_not_exists(#__ver) OR #__ver = :__ev)');
    } else {
      condParts.push('#__ver = :__ev');
    }
  }
  const exprParts = [];
  if (setClauses.length > 0) exprParts.push(`SET ${setClauses.join(', ')}`);
  if (removeClauses.length > 0) exprParts.push(`REMOVE ${removeClauses.join(', ')}`);
  return {
    UpdateExpression: exprParts.join(' '),
    ExpressionAttributeNames: names,
    ...(Object.keys(values).length > 0 ? { ExpressionAttributeValues: values } : {}),
    ...(condParts.length > 0 ? { ConditionExpression: condParts.join(' AND ') } : {}),
  };
}

async function getMember(email, defaultName) {
  if (!email) return null;
  const res = await ddb.send(new GetCommand({ TableName: TEAM_TABLE, Key: { email } }));
  if (res.Item) return res.Item;

  // Bootstrap initial admin ONLY if TEAM_TABLE is completely empty (prevents resurrecting a revoked admin)
  if (INITIAL_ADMIN_EMAIL && email === INITIAL_ADMIN_EMAIL) {
    const anyTeam = await ddb.send(new ScanCommand({ TableName: TEAM_TABLE, Limit: 1 }));
    if ((anyTeam.Items || []).length === 0) {
      const admin = {
        email,
        name: defaultName || email.split('@')[0] || 'Admin',
        role: 'admin',
        outfit: 'bronze',
        permissions: ADMIN_PERMS,
        addedAt: Date.now(),
        version: 1,
      };
      try {
        await ddb.send(
          new PutCommand({
            TableName: TEAM_TABLE,
            Item: admin,
            ConditionExpression: 'attribute_not_exists(email)',
          }),
        );
        return admin;
      } catch (err) {
        if (err?.name === 'ConditionalCheckFailedException') {
          const retry = await ddb.send(new GetCommand({ TableName: TEAM_TABLE, Key: { email } }));
          return retry.Item || null;
        }
        throw err;
      }
    }
  }
  return null;
}

export async function handler(event) {
  const method = event?.requestContext?.http?.method || 'GET';
  const routeKey = `${method} ${event?.routeKey?.split(' ')[1] || event?.rawPath || '/'}`;
  const email = getEmail(event);
  const nameClaim = getNameClaim(event, email);

  try {
    // GET /api/me
    if (routeKey === 'GET /api/me') {
      if (!email) return json(401, { error: 'Unauthorized' });
      const member = await getMember(email, nameClaim);
      if (!member) {
        return json(200, { email, role: 'learner', permissions: null });
      }
      // Auto-activate pending Mod invite on first Google sign-in using conditional UpdateCommand (never resurrect deleted mod)
      if (member.status === 'pending' || !member.name) {
        try {
          const upd = buildUpdateExpression(
            {
              name: member.name || nameClaim,
              status: 'active',
              activatedAt: member.activatedAt || Date.now(),
            },
            { bumpVersion: true, baseCondition: 'attribute_exists(email)' },
          );
          const out = await ddb.send(
            new UpdateCommand({
              TableName: TEAM_TABLE,
              Key: { email },
              ...upd,
              ReturnValues: 'ALL_NEW',
            }),
          );
          const activated = out.Attributes || member;
          return json(200, {
            ...activated,
            permissions: activated.role === 'admin' ? ADMIN_PERMS : activated.permissions,
          });
        } catch (err) {
          if (err?.name === 'ConditionalCheckFailedException') {
            return json(200, { email, role: 'learner', permissions: null });
          }
          throw err;
        }
      }
      return json(200, {
        ...member,
        permissions: member.role === 'admin' ? ADMIN_PERMS : member.permissions,
      });
    }

    // PATCH /api/me (atomic field-level update — never overwrites role/permissions or resurrects deleted member)
    if (routeKey === 'PATCH /api/me') {
      if (!email) return json(401, { error: 'Unauthorized' });
      const body = parseBody(event);
      if (!body) return json(400, { error: 'Invalid JSON' });
      const member = await getMember(email, nameClaim);
      if (!member) return json(200, { email, role: 'learner', updated: false });
      const fields = { status: 'active' };
      if (typeof body.name === 'string' && body.name.trim()) {
        fields.name = body.name.trim().slice(0, 100);
      }
      if (typeof body.outfit === 'string' && ALLOWED_OUTFITS.has(body.outfit.trim())) {
        fields.outfit = body.outfit.trim();
      }
      try {
        const upd = buildUpdateExpression(fields, {
          bumpVersion: true,
          baseCondition: 'attribute_exists(email)',
        });
        const out = await ddb.send(
          new UpdateCommand({
            TableName: TEAM_TABLE,
            Key: { email },
            ...upd,
            ReturnValues: 'ALL_NEW',
          }),
        );
        return json(200, out.Attributes || member);
      } catch (err) {
        if (err?.name === 'ConditionalCheckFailedException') {
          return json(200, { email, role: 'learner', updated: false });
        }
        throw err;
      }
    }

    // Team Management (Admin only)
    if (routeKey.startsWith('GET /api/team') || routeKey.startsWith('POST /api/team') || routeKey.startsWith('PATCH /api/team') || routeKey.startsWith('DELETE /api/team')) {
      const me = await getMember(email);
      if (!me || me.role !== 'admin') return json(403, { error: 'Admin role required' });

      if (routeKey === 'GET /api/team') {
        const members = await scanAll({ TableName: TEAM_TABLE });
        return json(200, { members });
      }

      if (routeKey === 'POST /api/team') {
        const body = parseBody(event);
        if (!body) return json(400, { error: 'Invalid JSON' });
        const targetEmail = String(body.email || '').trim().toLowerCase();
        const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : '';
        if (!/^[^\s@]+@gmail\.com$/i.test(targetEmail)) {
          return json(400, { error: 'Valid @gmail.com email required' });
        }
        const outfit =
          typeof body.outfit === 'string' && ALLOWED_OUTFITS.has(body.outfit.trim())
            ? body.outfit.trim()
            : 'sage';
        const item = {
          email: targetEmail,
          name,
          status: name ? 'active' : 'pending',
          role: 'mod',
          outfit,
          permissions: { ...DEFAULT_MOD_PERMS },
          addedAt: Date.now(),
        };
        try {
          await ddb.send(
            new PutCommand({
              TableName: TEAM_TABLE,
              Item: item,
              ConditionExpression: 'attribute_not_exists(email)',
            }),
          );
        } catch (err) {
          if (err?.name === 'ConditionalCheckFailedException') {
            return json(409, { error: 'Member already exists' });
          }
          throw err;
        }
        return json(201, item);
      }

      const decodedEmail = safeDecodeParam(event?.pathParameters?.email);
      if (decodedEmail === null) return json(400, { error: 'Invalid email encoding' });
      const targetEmail = decodedEmail.trim().toLowerCase();
      if (!targetEmail || targetEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
        return json(400, { error: 'Invalid email format' });
      }

      if (routeKey === 'PATCH /api/team/{email}') {
        const body = parseBody(event);
        if (!body) return json(400, { error: 'Invalid JSON' });
        const existing = await getMember(targetEmail);
        if (!existing) return json(404, { error: 'Member not found' });

        if (body.transferAdmin === true && targetEmail !== email) {
          try {
            await ddb.send(
              new TransactWriteCommand({
                TransactItems: [
                  {
                    Update: {
                      TableName: TEAM_TABLE,
                      Key: { email: targetEmail },
                      UpdateExpression: 'SET #r = :admin, #p = :adminPerms, #v = if_not_exists(#v, :zero) + :one',
                      ConditionExpression: 'attribute_exists(email)',
                      ExpressionAttributeNames: { '#r': 'role', '#p': 'permissions', '#v': 'version' },
                      ExpressionAttributeValues: {
                        ':admin': 'admin',
                        ':adminPerms': ADMIN_PERMS,
                        ':zero': 0,
                        ':one': 1,
                      },
                    },
                  },
                  {
                    Update: {
                      TableName: TEAM_TABLE,
                      Key: { email },
                      UpdateExpression: 'SET #r = :mod, #p = :modPerms, #v = if_not_exists(#v, :zero) + :one',
                      ConditionExpression: '#r = :admin',
                      ExpressionAttributeNames: { '#r': 'role', '#p': 'permissions', '#v': 'version' },
                      ExpressionAttributeValues: {
                        ':admin': 'admin',
                        ':mod': 'mod',
                        ':modPerms': DEFAULT_MOD_PERMS,
                        ':zero': 0,
                        ':one': 1,
                      },
                    },
                  },
                ],
              }),
            );
          } catch (err) {
            if (err?.name === 'TransactionCanceledException') {
              return json(409, {
                error: 'Chuyển quyền xung đột với thao tác khác. Vui lòng tải lại danh sách thành viên.',
                code: 'VERSION_CONFLICT',
              });
            }
            throw err;
          }
          return json(200, { transferredTo: targetEmail });
        }

        const nextRole = body.role === 'admin' ? 'admin' : existing.role;
        const nextPerms = { ...DEFAULT_MOD_PERMS, ...(existing.permissions || {}) };
        if (body.permissions && typeof body.permissions === 'object') {
          for (const key of ALLOWED_PERM_KEYS) {
            if (typeof body.permissions[key] === 'boolean') {
              nextPerms[key] = body.permissions[key];
            }
          }
        }
        const patchFields = {
          role: nextRole,
          permissions: nextRole === 'admin' ? ADMIN_PERMS : nextPerms,
        };
        if (typeof body.name === 'string' && body.name.trim()) {
          patchFields.name = body.name.trim().slice(0, 100);
        }
        try {
          const upd = buildUpdateExpression(patchFields, {
            bumpVersion: true,
            baseCondition: 'attribute_exists(email)',
            expectedVersion: body.expectedVersion,
          });
          const out = await ddb.send(
            new UpdateCommand({
              TableName: TEAM_TABLE,
              Key: { email: targetEmail },
              ...upd,
              ReturnValues: 'ALL_NEW',
            }),
          );
          return json(200, out.Attributes || existing);
        } catch (err) {
          if (err?.name === 'ConditionalCheckFailedException') {
            const latest = await getMember(targetEmail);
            if (!latest) return json(404, { error: 'Member not found' });
            return json(409, {
              error: 'Thông tin thành viên vừa được người khác cập nhật.',
              code: 'VERSION_CONFLICT',
              current: latest,
            });
          }
          throw err;
        }
      }

      if (routeKey === 'DELETE /api/team/{email}') {
        if (targetEmail === email) return json(400, { error: 'Cannot delete yourself' });
        try {
          await ddb.send(
            new DeleteCommand({
              TableName: TEAM_TABLE,
              Key: { email: targetEmail },
              ConditionExpression: '#r <> :admin',
              ExpressionAttributeNames: { '#r': 'role' },
              ExpressionAttributeValues: { ':admin': 'admin' },
            }),
          );
          return json(200, { deleted: targetEmail });
        } catch (err) {
          if (err?.name === 'ConditionalCheckFailedException') {
            return json(403, { error: 'Cannot delete another admin' });
          }
          throw err;
        }
      }
    }

    // Public Landing Page config (stored in STAGES_TABLE at sentinel stage = 0)
    if (routeKey === 'GET /api/site/landing') {
      const res = await ddb.send(new GetCommand({ TableName: STAGES_TABLE, Key: { stage: 0 } }));
      const item = res.Item;
      return json(200, { config: item?.config ?? null, updatedAt: item?.updatedAt ?? null });
    }

    if (routeKey === 'PUT /api/admin/site/landing') {
      const me = await getMember(email);
      if (!me || me.role !== 'admin') return json(403, { error: 'Admin role required' });
      const body = parseBody(event);
      if (!body || typeof body !== 'object') return json(400, { error: 'Invalid JSON' });
      const { expectedVersion, ...configPayload } = body;
      const nowIso = new Date().toISOString();
      const updatedBy = email || me.name || 'admin';
      try {
        const upd = buildUpdateExpression(
          { configType: 'landing', config: configPayload, updatedAt: nowIso, updatedBy },
          { bumpVersion: true, expectedVersion },
        );
        const out = await ddb.send(
          new UpdateCommand({
            TableName: STAGES_TABLE,
            Key: { stage: 0 },
            ...upd,
            ReturnValues: 'ALL_NEW',
          }),
        );
        const item = out.Attributes || {};
        await syncIndexHtmlMeta(item.config);
        return json(200, { config: item.config, updatedAt: item.updatedAt, updatedBy: item.updatedBy, version: item.version });
      } catch (err) {
        if (err?.name === 'ConditionalCheckFailedException') {
          const cur = await ddb.send(new GetCommand({ TableName: STAGES_TABLE, Key: { stage: 0 } }));
          return json(409, {
            error: 'Cấu hình Trang chủ vừa được Admin khác cập nhật.',
            code: 'VERSION_CONFLICT',
            current: cur.Item || null,
          });
        }
        throw err;
      }
    }

    // Youth Group Names config (stored in STAGES_TABLE at sentinel stage = -1)
    if (routeKey === 'GET /api/site/groups') {
      const res = await ddb.send(new GetCommand({ TableName: STAGES_TABLE, Key: { stage: -1 } }));
      const item = res.Item;
      return json(200, { groups: item?.groups ?? null, updatedAt: item?.updatedAt ?? null, version: item?.version ?? 0 });
    }

    if (routeKey === 'PUT /api/admin/site/groups') {
      const me = await getMember(email);
      if (!me || me.role !== 'admin') return json(403, { error: 'Admin role required' });
      const body = parseBody(event);
      if (!body || typeof body !== 'object') return json(400, { error: 'Invalid JSON' });
      const source = body.groups && typeof body.groups === 'object' ? body.groups : body;
      const groups = {};
      for (const key of ['A', 'B', 'C', 'D']) {
        const raw = typeof source[key] === 'string' ? source[key].trim().slice(0, 40) : '';
        groups[key] = raw || `Nhóm ${key}`;
      }
      const nowIso = new Date().toISOString();
      const updatedBy = email || me.name || 'admin';
      try {
        const upd = buildUpdateExpression(
          { configType: 'youth_groups', groups, updatedAt: nowIso, updatedBy },
          { bumpVersion: true, expectedVersion: body.expectedVersion },
        );
        const out = await ddb.send(
          new UpdateCommand({
            TableName: STAGES_TABLE,
            Key: { stage: -1 },
            ...upd,
            ReturnValues: 'ALL_NEW',
          }),
        );
        const item = out.Attributes || {};
        return json(200, { groups: item.groups, updatedAt: item.updatedAt, version: item.version });
      } catch (err) {
        if (err?.name === 'ConditionalCheckFailedException') {
          const cur = await ddb.send(new GetCommand({ TableName: STAGES_TABLE, Key: { stage: -1 } }));
          return json(409, {
            error: 'Tên nhóm vừa được Admin khác cập nhật.',
            code: 'VERSION_CONFLICT',
            current: cur.Item || null,
          });
        }
        throw err;
      }
    }

    // Stages
    if (routeKey === 'GET /api/stages') {
      const items = await scanAll({ TableName: STAGES_TABLE });
      const stages = items
        .filter((item) => Number(item.stage) > 0)
        .sort((a, b) => Number(a.stage) - Number(b.stage))
        .map(({ updatedBy: _updatedBy, ...rest }) => rest);
      return json(200, { stages });
    }

    if (routeKey === 'PUT /api/stages/{stage}') {
      const me = await getMember(email);
      if (!me || me.role !== 'admin') return json(403, { error: 'Admin role required' });
      const stageNum = Number(event?.pathParameters?.stage);
      if (!Number.isInteger(stageNum) || stageNum <= 0) return json(400, { error: 'Invalid stage' });
      const body = parseBody(event);
      if (!body || typeof body !== 'object') return json(400, { error: 'Invalid JSON' });
      const {
        expectedVersion,
        version: _ignoredVersion,
        updatedAt: _ignoredUpdatedAt,
        userEmail: _ignoredUserEmail,
        itemKey: _ignoredItemKey,
        stage: _ignoredStage,
        ...patch
      } = body;
      patch.updatedAt = new Date().toISOString();
      patch.updatedBy = email || me.name || 'admin';
      try {
        const upd = buildUpdateExpression(patch, { bumpVersion: true, expectedVersion });
        const out = await ddb.send(
          new UpdateCommand({
            TableName: STAGES_TABLE,
            Key: { stage: stageNum },
            ...upd,
            ReturnValues: 'ALL_NEW',
          }),
        );
        return json(200, out.Attributes || { stage: stageNum, ...patch });
      } catch (err) {
        if (err?.name === 'ConditionalCheckFailedException') {
          const cur = await ddb.send(new GetCommand({ TableName: STAGES_TABLE, Key: { stage: stageNum } }));
          return json(409, {
            error: `Chặng ${stageNum} vừa được Admin khác cập nhật. Vui lòng tải bản mới.`,
            code: 'VERSION_CONFLICT',
            current: cur.Item || null,
          });
        }
        throw err;
      }
    }

    // Lessons (Authenticated Admin/Mod read)
    if (routeKey === 'GET /api/admin/lessons') {
      if (!email) return json(401, { error: 'Unauthorized' });
      const me = await getMember(email);
      if (!me || (me.role !== 'admin' && me.role !== 'mod')) {
        return json(403, { error: 'Staff role required' });
      }
      const lessons = await scanAll({ TableName: LESSONS_TABLE });
      return json(200, { lessons });
    }

    // Seed missing base lessons into DynamoDB (Admin only; never overwrites existing rows)
    if (routeKey === 'POST /api/admin/lessons/seed') {
      if (!email) return json(401, { error: 'Unauthorized' });
      const me = await getMember(email);
      if (!me || me.role !== 'admin') {
        return json(403, { error: 'Admin only' });
      }
      const body = parseBody(event);
      const list = Array.isArray(body?.lessons) ? body.lessons : null;
      if (!list || list.length === 0 || list.length > 120) {
        return json(400, { error: 'Invalid lessons array (1..120 required)' });
      }
      const nowIso = new Date().toISOString();
      let inserted = 0;
      let skipped = 0;
      for (const raw of list) {
        if (!raw || typeof raw !== 'object') continue;
        const id = typeof raw.id === 'string' ? raw.id.trim() : '';
        if (!id || id.length > 128) continue;
        const item = {
          id,
          stage: Number.isFinite(Number(raw.stage)) ? Number(raw.stage) : 1,
          index: Number.isFinite(Number(raw.index)) ? Number(raw.index) : 1,
          topic: typeof raw.topic === 'string' ? raw.topic : '',
          book: typeof raw.book === 'string' ? raw.book : '',
          principleCode: typeof raw.principleCode === 'string' ? raw.principleCode : '',
          owner: typeof raw.owner === 'string' ? raw.owner : '',
          unlockDate: typeof raw.unlockDate === 'string' ? raw.unlockDate : '',
          status: raw.status === 'ready' ? 'ready' : 'draft',
          chapterId: typeof raw.chapterId === 'string' ? raw.chapterId : null,
          videoId: typeof raw.videoId === 'string' ? raw.videoId : `vid-${id}`,
          passageRef: typeof raw.passageRef === 'string' ? raw.passageRef : null,
          youtubeId: typeof raw.youtubeId === 'string' ? raw.youtubeId : null,
          version: 1,
          updatedAt: nowIso,
          updatedBy: email,
        };
        if (typeof raw.ownerEmail === 'string' && raw.ownerEmail.trim()) {
          item.ownerEmail = raw.ownerEmail.trim().toLowerCase();
        }
        try {
          await ddb.send(
            new PutCommand({
              TableName: LESSONS_TABLE,
              Item: item,
              ConditionExpression: 'attribute_not_exists(id)',
            }),
          );
          inserted += 1;
        } catch (err) {
          if (err?.name === 'ConditionalCheckFailedException') {
            skipped += 1;
          } else {
            throw err;
          }
        }
      }
      return json(200, { inserted, skipped });
    }

    // Delete a lesson row (Admin only)
    if (routeKey === 'DELETE /api/lessons/{id}') {
      if (!email) return json(401, { error: 'Unauthorized' });
      const me = await getMember(email);
      if (!me || me.role !== 'admin') {
        return json(403, { error: 'Admin only' });
      }
      const id = safeDecodeParam(event?.pathParameters?.id);
      if (id === null) return json(400, { error: 'Invalid lesson id encoding' });
      if (!id) return json(400, { error: 'Missing lesson id' });
      await ddb.send(new DeleteCommand({ TableName: LESSONS_TABLE, Key: { id } }));
      return json(200, { deleted: true, id });
    }

    // Lessons (Public read, or authenticated staff if authorizer present)
    if (routeKey === 'GET /api/lessons') {
      const me = email ? await getMember(email) : null;
      const allLessons = await scanAll({ TableName: LESSONS_TABLE });
      if (me?.role === 'admin' || me?.role === 'mod') {
        return json(200, { lessons: allLessons });
      }
      const today = todayIso();
      const publicLessons = allLessons.filter(
        (l) =>
          typeof l.unlockDate === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(l.unlockDate) &&
          l.unlockDate <= today &&
          l.passageRef &&
          l.youtubeId,
      );
      return json(200, { lessons: publicLessons });
    }

    if (routeKey === 'PUT /api/lessons/{id}') {
      const me = await getMember(email);
      if (!me) return json(403, { error: 'Team member required' });
      const id = safeDecodeParam(event?.pathParameters?.id);
      if (id === null) return json(400, { error: 'Invalid lesson id encoding' });
      if (!id) return json(400, { error: 'Missing lesson id' });
      const body = parseBody(event);
      if (!body || typeof body !== 'object') return json(400, { error: 'Invalid JSON' });

      const existingRes = await ddb.send(new GetCommand({ TableName: LESSONS_TABLE, Key: { id } }));
      const existing = existingRes.Item;
      const perms = me.role === 'admin' ? ADMIN_PERMS : me.permissions || DEFAULT_MOD_PERMS;

      if (!existing && me.role !== 'admin' && !perms.canAddLessons) {
        return json(403, { error: 'Permission denied: canAddLessons' });
      }
      if (!existing && id.startsWith('lesson-') && me.role !== 'admin') {
        return json(403, { error: 'Cannot create or claim template lesson ID' });
      }
      if (existing && me.role !== 'admin' && existing.ownerEmail !== email) {
        return json(403, { error: 'Cannot edit another moderator lesson' });
      }

      const patchFields = {
        updatedAt: new Date().toISOString(),
        updatedBy: email,
      };
      const removeFields = [];
      if (!existing) {
        patchFields.ownerEmail = email;
      }
      if (perms.canEditInfoAndSchedule) {
        for (const k of ['topic', 'book', 'chapterId', 'passageRef', 'unlockDate', 'stage', 'index']) {
          if (body[k] !== undefined) patchFields[k] = body[k];
        }
        if (body.passages !== undefined) {
          if (body.passages === null) {
            patchFields.passages = null;
          } else {
            if (!Array.isArray(body.passages) || body.passages.length > 6) {
              return json(400, { error: 'Invalid passages (expected array of up to 6 ranges)' });
            }
            const cleanPassages = [];
            for (let i = 0; i < body.passages.length; i += 1) {
              const p = body.passages[i];
              if (!p || typeof p !== 'object' || Array.isArray(p)) {
                return json(400, { error: 'Invalid passage entry' });
              }
              const book = typeof p.book === 'string' ? p.book.trim().slice(0, 60) : '';
              const startChapter = Number(p.startChapter);
              if (!book || !Number.isInteger(startChapter) || startChapter < 1) {
                return json(400, { error: 'Invalid passage book or startChapter' });
              }
              const entry = {
                id: typeof p.id === 'string' && p.id.trim() ? p.id.trim().slice(0, 40) : `p-${i + 1}`,
                book,
                startChapter,
              };
              if (p.endChapter !== undefined && p.endChapter !== null && p.endChapter !== '') {
                const ec = Number(p.endChapter);
                if (!Number.isInteger(ec) || ec < startChapter || ec - startChapter > 4) {
                  return json(400, { error: 'Invalid endChapter (max 5 chapters per range)' });
                }
                entry.endChapter = ec;
              }
              if (p.startVerse !== undefined && p.startVerse !== null && p.startVerse !== '') {
                const sv = Number(p.startVerse);
                if (!Number.isInteger(sv) || sv < 1) {
                  return json(400, { error: 'Invalid startVerse' });
                }
                entry.startVerse = sv;
              }
              if (p.endVerse !== undefined && p.endVerse !== null && p.endVerse !== '') {
                const ev = Number(p.endVerse);
                if (!Number.isInteger(ev) || ev < 1) {
                  return json(400, { error: 'Invalid endVerse' });
                }
                entry.endVerse = ev;
              }
              cleanPassages.push(entry);
            }
            patchFields.passages = cleanPassages;
          }
        }
      }
      if ((perms.canEditInfoAndSchedule || perms.canEditVideo) && body.principleCode !== undefined) {
        if (body.principleCode !== null && typeof body.principleCode !== 'string') {
          return json(400, { error: 'Invalid principleCode' });
        }
        patchFields.principleCode =
          typeof body.principleCode === 'string' ? body.principleCode.trim().slice(0, 40) : '';
      }
      if (me.role === 'admin' && body.ownerEmail !== undefined) {
        if (body.ownerEmail === null || String(body.ownerEmail).trim() === '') {
          delete patchFields.ownerEmail;
          removeFields.push('ownerEmail');
        } else {
          patchFields.ownerEmail = String(body.ownerEmail).trim().toLowerCase();
        }
      }
      if (perms.canEditVideo) {
        if (body.youtubeId !== undefined) {
          if (body.youtubeId !== null && typeof body.youtubeId !== 'string') {
            return json(400, { error: 'Invalid youtubeId' });
          }
          const ytId = typeof body.youtubeId === 'string' ? body.youtubeId.trim() : '';
          if (ytId && !/^[A-Za-z0-9_-]{11}$/.test(ytId)) {
            return json(400, { error: 'Invalid youtubeId' });
          }
          patchFields.youtubeId = body.youtubeId === null ? null : ytId;
        }
        if (body.youtubeUrl !== undefined) {
          if (body.youtubeUrl !== null && typeof body.youtubeUrl !== 'string') {
            return json(400, { error: 'Invalid youtubeUrl' });
          }
          const ytUrl = typeof body.youtubeUrl === 'string' ? body.youtubeUrl.trim() : '';
          if (ytUrl) {
            let parsedUrl;
            try {
              parsedUrl = new URL(ytUrl);
            } catch {
              return json(400, { error: 'Invalid youtubeUrl' });
            }
            const allowedHosts = new Set([
              'youtube.com',
              'www.youtube.com',
              'm.youtube.com',
              'youtu.be',
              'www.youtube-nocookie.com',
              'youtube-nocookie.com',
            ]);
            if (parsedUrl.protocol !== 'https:' || !allowedHosts.has(parsedUrl.hostname.toLowerCase())) {
              return json(400, { error: 'Invalid youtubeUrl' });
            }
          }
          patchFields.youtubeUrl = body.youtubeUrl === null ? null : ytUrl;
        }
        for (const k of ['vttPath', 'subtitleSource', 'videoTitle', 'videoDurationSec']) {
          if (body[k] !== undefined) patchFields[k] = body[k];
        }
      }
      if (perms.canEditQuestions) {
        for (const k of ['studyQuestions', 'videoQuestions', 'endingCards']) {
          if (body[k] !== undefined) patchFields[k] = body[k];
        }
      }

      let baseCondition = '';
      const extraNames = {};
      const extraValues = {};
      if (!existing) {
        baseCondition = 'attribute_not_exists(id)';
      } else if (me.role !== 'admin') {
        baseCondition = '#ownerEmail = :me';
        extraNames['#ownerEmail'] = 'ownerEmail';
        extraValues[':me'] = email;
      }

      try {
        const upd = buildUpdateExpression(patchFields, {
          bumpVersion: true,
          expectedVersion: body.expectedVersion,
          baseCondition,
          removeFields,
          extraNames,
          extraValues,
        });
        const out = await ddb.send(
          new UpdateCommand({
            TableName: LESSONS_TABLE,
            Key: { id },
            ...upd,
            ReturnValues: 'ALL_NEW',
          }),
        );
        return json(200, out.Attributes || { id, ...patchFields });
      } catch (err) {
        if (err?.name === 'ConditionalCheckFailedException') {
          const curRes = await ddb.send(new GetCommand({ TableName: LESSONS_TABLE, Key: { id } }));
          return json(409, {
            error: 'Bài học này vừa được người khác cập nhật. Tải bản mới để tránh ghi đè dữ liệu.',
            code: 'VERSION_CONFLICT',
            current: curRes.Item || null,
          });
        }
        throw err;
      }
    }

    // Learner Progress
    if (routeKey === 'GET /api/progress') {
      if (!email) return json(401, { error: 'Unauthorized' });
      const qs = event.queryStringParameters || {};
      const scope = String(qs.scope || '').trim().toLowerCase();

      if (scope === 'bootstrap') {
        const [profileRes, stateRes] = await Promise.all([
          ddb.send(new GetCommand({ TableName: PROGRESS_TABLE, Key: { userEmail: email, itemKey: 'PROFILE' } })),
          ddb.send(new GetCommand({ TableName: PROGRESS_TABLE, Key: { userEmail: email, itemKey: 'STUDY_STATE' } })),
        ]);
        const items = [profileRes.Item, stateRes.Item].filter(Boolean);
        return json(200, { items });
      }

      if (scope === 'lesson') {
        const idRe = /^[A-Za-z0-9_-]{1,100}$/;
        const lessonId = typeof qs.lessonId === 'string' && idRe.test(qs.lessonId.trim()) ? qs.lessonId.trim() : '';
        const chapterId = typeof qs.chapterId === 'string' && idRe.test(qs.chapterId.trim()) ? qs.chapterId.trim() : '';
        const videoId = typeof qs.videoId === 'string' && idRe.test(qs.videoId.trim()) ? qs.videoId.trim() : '';
        const keys = [];
        if (lessonId) keys.push(`DRAFT#${lessonId}`);
        if (chapterId) keys.push(`SUBMISSION#study:${chapterId}`);
        if (videoId) keys.push(`SUBMISSION#video:${videoId}`);
        if (keys.length === 0) return json(200, { items: [] });
        const results = await Promise.all(
          keys.map((k) =>
            ddb.send(new GetCommand({ TableName: PROGRESS_TABLE, Key: { userEmail: email, itemKey: k } })),
          ),
        );
        return json(200, { items: results.map((r) => r.Item).filter(Boolean) });
      }

      if (scope === 'reflections') {
        const [drafts, videoSubs] = await Promise.all([
          queryAll({
            TableName: PROGRESS_TABLE,
            KeyConditionExpression: 'userEmail = :e AND begins_with(itemKey, :p)',
            ExpressionAttributeValues: { ':e': email, ':p': 'DRAFT#' },
          }),
          queryAll({
            TableName: PROGRESS_TABLE,
            KeyConditionExpression: 'userEmail = :e AND begins_with(itemKey, :p)',
            ExpressionAttributeValues: { ':e': email, ':p': 'SUBMISSION#video:' },
          }),
        ]);
        return json(200, { items: [...drafts, ...videoSubs] });
      }

      const items = await queryAll({
        TableName: PROGRESS_TABLE,
        KeyConditionExpression: 'userEmail = :e',
        ExpressionAttributeValues: { ':e': email },
      });
      return json(200, { items });
    }

    if (routeKey === 'PUT /api/progress') {
      if (!email) return json(401, { error: 'Unauthorized' });
      const body = parseBody(event);
      if (!body) return json(400, { error: 'Invalid JSON' });
      const itemKey = typeof body?.itemKey === 'string' ? body.itemKey.trim() : '';
      const isSubmissionItem = /^SUBMISSION#(study|video):[A-Za-z0-9_-]{1,100}$/.test(itemKey);
      const isDraftItem = /^DRAFT#[A-Za-z0-9_-]{1,100}$/.test(itemKey);
      if (itemKey !== 'PROFILE' && itemKey !== 'STUDY_STATE' && !isSubmissionItem && !isDraftItem) {
        return json(400, {
          error: 'Invalid itemKey (expected PROFILE, STUDY_STATE, DRAFT#<id>, or SUBMISSION#study|video:<id>)',
        });
      }
      const {
        itemKey: _ignoredKey,
        userEmail: _ignoredEmail,
        version: _ignoredVersion,
        expectedVersion: rawExpectedVersion,
        updatedAt: _ignoredUpdatedAt,
        ...rawFields
      } = body;
      const expectedVersion =
        typeof rawExpectedVersion === 'number' && Number.isInteger(rawExpectedVersion) && rawExpectedVersion >= 0
          ? rawExpectedVersion
          : undefined;

      const fields = {};
      if (isSubmissionItem) {
        if (rawFields.deleted === true) {
          await ddb.send(
            new DeleteCommand({
              TableName: PROGRESS_TABLE,
              Key: { userEmail: email, itemKey },
            }),
          );
          return json(200, { deleted: true, itemKey });
        }
        const kind = rawFields.kind;
        if (kind !== 'study' && kind !== 'video') {
          return json(400, { error: 'Invalid kind (expected study or video)' });
        }
        if (typeof rawFields.targetId !== 'string' || !rawFields.targetId.trim()) {
          return json(400, { error: 'Invalid targetId' });
        }
        fields.kind = kind;
        fields.targetId = rawFields.targetId.trim().slice(0, 128);
        if (typeof rawFields.lessonId === 'string' && rawFields.lessonId.trim()) {
          fields.lessonId = rawFields.lessonId.trim().slice(0, 128);
        }
        if (typeof rawFields.submittedAt !== 'number' || !Number.isFinite(rawFields.submittedAt)) {
          return json(400, { error: 'Invalid submittedAt' });
        }
        fields.submittedAt = rawFields.submittedAt;
        if (!Array.isArray(rawFields.questions)) {
          return json(400, { error: 'Invalid questions (expected array)' });
        }
        fields.questions = rawFields.questions;
        if (
          !rawFields.answers ||
          typeof rawFields.answers !== 'object' ||
          Array.isArray(rawFields.answers)
        ) {
          return json(400, { error: 'Invalid answers (expected object)' });
        }
        fields.answers = rawFields.answers;
        if (
          rawFields.summary !== undefined &&
          (!rawFields.summary ||
            typeof rawFields.summary !== 'object' ||
            Array.isArray(rawFields.summary))
        ) {
          return json(400, { error: 'Invalid summary (expected object)' });
        }
        if (rawFields.summary !== undefined) fields.summary = rawFields.summary;
        // Learners cannot self-mark submissions as reviewed
        fields.review = { status: 'pending' };
      } else if (isDraftItem) {
        if (rawFields.deleted === true) {
          await ddb.send(
            new DeleteCommand({
              TableName: PROGRESS_TABLE,
              Key: { userEmail: email, itemKey },
            }),
          );
          return json(200, { deleted: true, itemKey });
        }
        if (typeof rawFields.lessonId === 'string' && rawFields.lessonId.trim()) {
          fields.lessonId = rawFields.lessonId.trim().slice(0, 128);
        }
        for (const k of ['answers', 'videoAnswers']) {
          if (rawFields[k] !== undefined) {
            if (rawFields[k] !== null && (typeof rawFields[k] !== 'object' || Array.isArray(rawFields[k]))) {
              return json(400, { error: `Invalid ${k} (expected object or null)` });
            }
            fields[k] = rawFields[k];
          }
        }
        if (rawFields.draftUpdatedAt !== undefined) {
          if (typeof rawFields.draftUpdatedAt !== 'number' || !Number.isFinite(rawFields.draftUpdatedAt)) {
            return json(400, { error: 'Invalid draftUpdatedAt (expected finite number)' });
          }
          fields.draftUpdatedAt = rawFields.draftUpdatedAt;
        }
      } else if (itemKey === 'PROFILE') {
        for (const k of ['lastName', 'firstName', 'displayName', 'characterName']) {
          if (rawFields[k] !== undefined) {
            if (typeof rawFields[k] !== 'string') {
              return json(400, { error: `Invalid ${k} (expected string)` });
            }
            fields[k] = rawFields[k].trim().slice(0, 120);
          }
        }
        if (rawFields.birthday !== undefined) {
          if (typeof rawFields.birthday !== 'string') {
            return json(400, { error: 'Invalid birthday (expected string)' });
          }
          const bday = rawFields.birthday.trim();
          if (bday && !/^\d{4}-\d{2}-\d{2}$/.test(bday)) {
            return json(400, { error: 'Invalid birthday format (expected YYYY-MM-DD)' });
          }
          fields.birthday = bday;
        }
        if (rawFields.youthGroup !== undefined) {
          if (typeof rawFields.youthGroup !== 'string') {
            return json(400, { error: 'Invalid youthGroup (expected string)' });
          }
          const yg = rawFields.youthGroup.trim().toUpperCase();
          if (yg && !['A', 'B', 'C', 'D'].includes(yg)) {
            return json(400, { error: 'Invalid youthGroup (expected A, B, C, D or empty)' });
          }
          fields.youthGroup = yg;
        }
        if (rawFields.outfit !== undefined) {
          if (typeof rawFields.outfit !== 'string') {
            return json(400, { error: 'Invalid outfit (expected string)' });
          }
          fields.outfit = rawFields.outfit.trim().slice(0, 40);
        }
        if (rawFields.onboardingCompleted !== undefined) {
          if (typeof rawFields.onboardingCompleted !== 'boolean') {
            return json(400, { error: 'Invalid onboardingCompleted (expected boolean)' });
          }
          fields.onboardingCompleted = rawFields.onboardingCompleted;
        }
      } else {
        // itemKey === 'STUDY_STATE'
        if (rawFields.activeLessonId !== undefined) {
          if (rawFields.activeLessonId !== null && typeof rawFields.activeLessonId !== 'string') {
            return json(400, { error: 'Invalid activeLessonId' });
          }
          fields.activeLessonId =
            typeof rawFields.activeLessonId === 'string' ? rawFields.activeLessonId.trim().slice(0, 128) : null;
        }
        for (const k of ['highlights', 'answers', 'videoAnswers', 'submissionSnapshots', 'rewindAnchorsByStage', 'rewindAnchor']) {
          if (rawFields[k] !== undefined) {
            if (rawFields[k] !== null && (typeof rawFields[k] !== 'object' || Array.isArray(rawFields[k]))) {
              return json(400, { error: `Invalid ${k} (expected object or null)` });
            }
            fields[k] = rawFields[k];
          }
        }
        for (const k of ['completedVideoIds', 'submittedStudyChapterIds', 'submittedVideoIds', 'completedRewindStages', 'answeredStudyQIds', 'answeredVideoQIds']) {
          if (rawFields[k] !== undefined) {
            if (!Array.isArray(rawFields[k])) {
              return json(400, { error: `Invalid ${k} (expected array)` });
            }
            fields[k] = rawFields[k];
          }
        }
      }

      fields.updatedAt = new Date().toISOString();
      const upd = buildUpdateExpression(fields, { bumpVersion: true, expectedVersion });
      try {
        const out = await ddb.send(
          new UpdateCommand({
            TableName: PROGRESS_TABLE,
            Key: { userEmail: email, itemKey },
            ...upd,
            ReturnValues: 'ALL_NEW',
          }),
        );
        return json(200, out.Attributes || { userEmail: email, itemKey, ...fields });
      } catch (err) {
        if (err?.name === 'ConditionalCheckFailedException') {
          const curRes = await ddb.send(
            new GetCommand({
              TableName: PROGRESS_TABLE,
              Key: { userEmail: email, itemKey },
            }),
          );
          return json(409, {
            error: 'Version conflict',
            serverItem: curRes.Item || null,
          });
        }
        throw err;
      }
    }

    // Learners Directory (Admin or Mod with canViewLearners permission)
    if (routeKey === 'GET /api/learners') {
      if (!email) return json(401, { error: 'Unauthorized' });
      const me = await getMember(email, nameClaim);
      const allowed = me && (me.role === 'admin' || me.permissions?.canViewLearners === true);
      if (!allowed) return json(403, { error: 'Permission denied: canViewLearners' });

      const [progItems, teamItems] = await Promise.all([
        scanAll({
          TableName: PROGRESS_TABLE,
          ProjectionExpression:
            'userEmail, itemKey, updatedAt, lastName, firstName, displayName, birthday, youthGroup, onboardingCompleted, completed, videoDone, completedVideoIds',
        }),
        scanAll({ TableName: TEAM_TABLE }),
      ]);

      const teamMap = new Map();
      for (const m of teamItems) {
        if (m.email) teamMap.set(String(m.email).toLowerCase(), m);
      }

      const byEmail = new Map();
      const ensure = (addr) => {
        const key = String(addr || '').toLowerCase();
        if (!byEmail.has(key)) {
          const staff = teamMap.get(key);
          byEmail.set(key, {
            email: key,
            displayName: staff?.name || key.split('@')[0],
            lastName: '',
            firstName: '',
            birthday: '',
            youthGroup: '',
            role: staff?.role || 'learner',
            onboardingCompleted: false,
            completedLessons: 0,
            progressCount: 0,
            lastActiveAt: staff?.activatedAt ? new Date(staff.activatedAt).toISOString() : null,
          });
        }
        return byEmail.get(key);
      };

      for (const m of teamItems) {
        if (m.email) ensure(m.email);
      }

      for (const item of progItems) {
        if (!item.userEmail) continue;
        const row = ensure(item.userEmail);
        if (item.updatedAt && (!row.lastActiveAt || item.updatedAt > row.lastActiveAt)) {
          row.lastActiveAt = item.updatedAt;
        }
        if (item.itemKey === 'PROFILE') {
          row.lastName = String(item.lastName || '').trim();
          row.firstName = String(item.firstName || '').trim();
          const fullName = `${row.lastName} ${row.firstName}`.trim();
          if (fullName) row.displayName = fullName;
          else if (item.displayName) row.displayName = String(item.displayName);
          row.birthday = String(item.birthday || '');
          row.youthGroup = String(item.youthGroup || '');
          row.onboardingCompleted = item.onboardingCompleted === true;
        } else if (typeof item.itemKey === 'string' && item.itemKey.startsWith('SUBMISSION#')) {
          row.progressCount += 1;
        } else if (item.itemKey === 'STUDY_STATE') {
          if (Array.isArray(item.completedVideoIds)) {
            row.completedLessons = Math.max(row.completedLessons, item.completedVideoIds.length);
          }
        } else {
          row.progressCount += 1;
          if (item.completed === true || item.videoDone === true) {
            row.completedLessons += 1;
          }
        }
      }

      const learners = Array.from(byEmail.values()).sort((a, b) =>
        (b.lastActiveAt || '').localeCompare(a.lastActiveAt || ''),
      );
      return json(200, { learners });
    }

    // Admin-only Learner Profile Update & Account Deletion
    if (routeKey === 'PATCH /api/learners/{email}' || routeKey === 'DELETE /api/learners/{email}') {
      if (!email) return json(401, { error: 'Unauthorized' });
      const me = await getMember(email, nameClaim);
      if (!me || me.role !== 'admin') return json(403, { error: 'Admin role required' });

      const decodedEmail = safeDecodeParam(event?.pathParameters?.email);
      if (decodedEmail === null) return json(400, { error: 'Invalid email encoding' });
      const targetEmail = decodedEmail.trim().toLowerCase();
      if (!targetEmail || targetEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
        return json(400, { error: 'Invalid email format' });
      }

      if (routeKey === 'PATCH /api/learners/{email}') {
        const body = parseBody(event);
        if (!body || typeof body !== 'object') return json(400, { error: 'Invalid JSON' });

        const lastName = typeof body.lastName === 'string' ? body.lastName.trim().slice(0, 60) : '';
        const firstName = typeof body.firstName === 'string' ? body.firstName.trim().slice(0, 60) : '';
        const birthday = typeof body.birthday === 'string' ? body.birthday.trim() : '';
        if (birthday && !/^\d{4}-\d{2}-\d{2}$/.test(birthday)) {
          return json(400, { error: 'Invalid birthday format (expected YYYY-MM-DD)' });
        }
        const youthGroup = typeof body.youthGroup === 'string' ? body.youthGroup.trim().toUpperCase() : '';
        if (youthGroup && !['A', 'B', 'C', 'D'].includes(youthGroup)) {
          return json(400, { error: 'Invalid youthGroup (expected A, B, C, D or empty)' });
        }

        const existingRes = await ddb.send(
          new GetCommand({
            TableName: PROGRESS_TABLE,
            Key: { userEmail: targetEmail, itemKey: 'PROFILE' },
          }),
        );
        const existingProfile = existingRes.Item || {};
        const fullName = `${lastName} ${firstName}`.trim();
        const displayName =
          fullName ||
          (typeof existingProfile.displayName === 'string' && existingProfile.displayName.trim()) ||
          targetEmail.split('@')[0];
        const onboardingCompleted = Boolean(lastName && firstName && youthGroup);
        const updatedAt = new Date().toISOString();

        const profUpd = buildUpdateExpression(
          {
            lastName,
            firstName,
            displayName,
            characterName: displayName,
            birthday,
            youthGroup,
            onboardingCompleted,
            updatedAt,
          },
          { bumpVersion: true },
        );
        await ddb.send(
          new UpdateCommand({
            TableName: PROGRESS_TABLE,
            Key: { userEmail: targetEmail, itemKey: 'PROFILE' },
            ...profUpd,
          }),
        );

        // Keep TeamMembersTable display name in sync if target is staff (never resurrect deleted member)
        if (fullName) {
          try {
            const teamUpd = buildUpdateExpression(
              { name: fullName },
              { bumpVersion: true, baseCondition: 'attribute_exists(email)' },
            );
            await ddb.send(
              new UpdateCommand({
                TableName: TEAM_TABLE,
                Key: { email: targetEmail },
                ...teamUpd,
              }),
            );
          } catch (err) {
            if (err?.name !== 'ConditionalCheckFailedException') throw err;
          }
        }

        return json(200, {
          email: targetEmail,
          lastName,
          firstName,
          displayName,
          birthday,
          youthGroup,
          onboardingCompleted,
          updatedAt,
        });
      }

      if (routeKey === 'DELETE /api/learners/{email}') {
        if (targetEmail === email) {
          return json(400, { error: 'Cannot delete yourself' });
        }
        const staffRes = await ddb.send(
          new GetCommand({ TableName: TEAM_TABLE, Key: { email: targetEmail } }),
        );
        if (staffRes.Item?.role === 'admin') {
          return json(400, { error: 'Cannot delete an admin account' });
        }

        // Delete Cognito user FIRST so no new authenticated writes can happen while purging DB rows
        let cognitoDeleted = 0;
        if (USER_POOL_ID) {
          try {
            const safeEmailFilter = targetEmail.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
            const listed = await cognito.send(
              new ListUsersCommand({
                UserPoolId: USER_POOL_ID,
                Filter: `email = "${safeEmailFilter}"`,
              }),
            );
            for (const u of listed.Users || []) {
              if (u.Username) {
                await cognito.send(
                  new AdminDeleteUserCommand({
                    UserPoolId: USER_POOL_ID,
                    Username: u.Username,
                  }),
                );
                cognitoDeleted += 1;
              }
            }
          } catch (err) {
            console.error('Cognito delete user error:', err);
            return json(502, { error: 'Failed to delete Cognito user' });
          }
        }

        if (staffRes.Item) {
          try {
            await ddb.send(
              new DeleteCommand({
                TableName: TEAM_TABLE,
                Key: { email: targetEmail },
                ConditionExpression: '#r <> :admin',
                ExpressionAttributeNames: { '#r': 'role' },
                ExpressionAttributeValues: { ':admin': 'admin' },
              }),
            );
          } catch (err) {
            if (err?.name === 'ConditionalCheckFailedException') {
              return json(400, { error: 'Cannot delete an admin account' });
            }
            throw err;
          }
        }

        const progItems = await queryAll({
          TableName: PROGRESS_TABLE,
          KeyConditionExpression: 'userEmail = :e',
          ExpressionAttributeValues: { ':e': targetEmail },
        });
        for (const it of progItems) {
          if (it.itemKey) {
            await ddb.send(
              new DeleteCommand({
                TableName: PROGRESS_TABLE,
                Key: { userEmail: targetEmail, itemKey: it.itemKey },
              }),
            );
          }
        }

        return json(200, {
          deleted: targetEmail,
          progressDeleted: progItems.length,
          cognitoDeleted,
        });
      }
    }

    return json(404, { error: `Route not found: ${routeKey}` });
  } catch (err) {
    console.error(err);
    return json(500, { error: 'Internal server error' });
  }
}
