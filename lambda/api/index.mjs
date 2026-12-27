import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  ScanCommand,
} from '@aws-sdk/lib-dynamodb';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const TEAM_TABLE = process.env.TEAM_TABLE;
const STAGES_TABLE = process.env.STAGES_TABLE;
const LESSONS_TABLE = process.env.LESSONS_TABLE;
const PROGRESS_TABLE = process.env.PROGRESS_TABLE;
const INITIAL_ADMIN_EMAIL = (process.env.INITIAL_ADMIN_EMAIL || '').toLowerCase();

const ADMIN_PERMS = {
  canAddLessons: true,
  canEditInfoAndSchedule: true,
  canEditVideo: true,
  canEditQuestions: true,
};

const DEFAULT_MOD_PERMS = {
  canAddLessons: false,
  canEditInfoAndSchedule: false,
  canEditVideo: false,
  canEditQuestions: true,
};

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

function parseBody(event) {
  if (!event?.body) return {};
  try {
    return JSON.parse(event.body);
  } catch {
    return null;
  }
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function getNameClaim(event, email) {
  const claim = event?.requestContext?.authorizer?.jwt?.claims?.name;
  if (typeof claim === 'string' && claim.trim()) return claim.trim();
  return email ? email.split('@')[0] : 'Admin';
}

async function getMember(email, defaultName) {
  if (!email) return null;
  const res = await ddb.send(new GetCommand({ TableName: TEAM_TABLE, Key: { email } }));
  if (res.Item) return res.Item;

  // Bootstrap initial admin from stack parameter if not seeded yet
  if (INITIAL_ADMIN_EMAIL && email === INITIAL_ADMIN_EMAIL) {
    const admin = {
      email,
      name: defaultName || email.split('@')[0] || 'Admin',
      role: 'admin',
      outfit: 'bronze',
      permissions: ADMIN_PERMS,
      addedAt: Date.now(),
    };
    await ddb.send(new PutCommand({ TableName: TEAM_TABLE, Item: admin }));
    return admin;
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
      // Auto-activate pending Mod invite on first Google sign-in using real Profile/Google name
      if (member.status === 'pending' || !member.name) {
        const activated = {
          ...member,
          name: member.name || nameClaim,
          status: 'active',
          activatedAt: member.activatedAt || Date.now(),
        };
        await ddb.send(new PutCommand({ TableName: TEAM_TABLE, Item: activated }));
        return json(200, {
          ...activated,
          permissions: activated.role === 'admin' ? ADMIN_PERMS : activated.permissions,
        });
      }
      return json(200, {
        ...member,
        permissions: member.role === 'admin' ? ADMIN_PERMS : member.permissions,
      });
    }

    // PATCH /api/me (sync display name / outfit from Profile -> TeamMembersTable)
    if (routeKey === 'PATCH /api/me') {
      if (!email) return json(401, { error: 'Unauthorized' });
      const body = parseBody(event);
      if (!body) return json(400, { error: 'Invalid JSON' });
      const member = await getMember(email, nameClaim);
      if (!member) return json(200, { email, role: 'learner', updated: false });
      const nextName =
        typeof body.name === 'string' && body.name.trim() ? body.name.trim() : member.name;
      const nextOutfit =
        typeof body.outfit === 'string' && body.outfit.trim() ? body.outfit.trim() : member.outfit;
      const updated = { ...member, name: nextName, outfit: nextOutfit, status: 'active' };
      await ddb.send(new PutCommand({ TableName: TEAM_TABLE, Item: updated }));
      return json(200, updated);
    }

    // Team Management (Admin only)
    if (routeKey.startsWith('GET /api/team') || routeKey.startsWith('POST /api/team') || routeKey.startsWith('PATCH /api/team') || routeKey.startsWith('DELETE /api/team')) {
      const me = await getMember(email);
      if (!me || me.role !== 'admin') return json(403, { error: 'Admin role required' });

      if (routeKey === 'GET /api/team') {
        const res = await ddb.send(new ScanCommand({ TableName: TEAM_TABLE }));
        return json(200, { members: res.Items || [] });
      }

      if (routeKey === 'POST /api/team') {
        const body = parseBody(event);
        if (!body) return json(400, { error: 'Invalid JSON' });
        const targetEmail = String(body.email || '').trim().toLowerCase();
        const name = typeof body.name === 'string' ? body.name.trim() : '';
        if (!/^[^\s@]+@gmail\.com$/i.test(targetEmail)) {
          return json(400, { error: 'Valid @gmail.com email required' });
        }
        const item = {
          email: targetEmail,
          name,
          status: name ? 'active' : 'pending',
          role: 'mod',
          outfit: body.outfit || 'sage',
          permissions: { ...DEFAULT_MOD_PERMS },
          addedAt: Date.now(),
        };
        await ddb.send(new PutCommand({ TableName: TEAM_TABLE, Item: item }));
        return json(201, item);
      }

      const targetEmail = decodeURIComponent(event?.pathParameters?.email || '').toLowerCase();
      if (!targetEmail) return json(400, { error: 'Missing email' });

      if (routeKey === 'PATCH /api/team/{email}') {
        const body = parseBody(event);
        if (!body) return json(400, { error: 'Invalid JSON' });
        const existing = await getMember(targetEmail);
        if (!existing) return json(404, { error: 'Member not found' });

        if (body.transferAdmin === true && targetEmail !== email) {
          await ddb.send(
            new PutCommand({
              TableName: TEAM_TABLE,
              Item: { ...existing, role: 'admin', permissions: ADMIN_PERMS },
            }),
          );
          await ddb.send(
            new PutCommand({
              TableName: TEAM_TABLE,
              Item: { ...me, role: 'mod', permissions: DEFAULT_MOD_PERMS },
            }),
          );
          return json(200, { transferredTo: targetEmail });
        }

        const nextRole = body.role === 'admin' ? 'admin' : existing.role;
        const nextName =
          typeof body.name === 'string' && body.name.trim() ? body.name.trim() : existing.name;
        const updated = {
          ...existing,
          name: nextName,
          role: nextRole,
          permissions:
            nextRole === 'admin'
              ? ADMIN_PERMS
              : { ...existing.permissions, ...(body.permissions || {}) },
        };
        await ddb.send(new PutCommand({ TableName: TEAM_TABLE, Item: updated }));
        return json(200, updated);
      }

      if (routeKey === 'DELETE /api/team/{email}') {
        if (targetEmail === email) return json(400, { error: 'Cannot delete yourself' });
        await ddb.send(new DeleteCommand({ TableName: TEAM_TABLE, Key: { email: targetEmail } }));
        return json(200, { deleted: targetEmail });
      }
    }

    // Stages
    if (routeKey === 'GET /api/stages') {
      const res = await ddb.send(new ScanCommand({ TableName: STAGES_TABLE }));
      const stages = (res.Items || []).sort((a, b) => Number(a.stage) - Number(b.stage));
      return json(200, { stages });
    }

    if (routeKey === 'PUT /api/stages/{stage}') {
      const me = await getMember(email);
      if (!me || me.role !== 'admin') return json(403, { error: 'Admin role required' });
      const stageNum = Number(event?.pathParameters?.stage);
      if (!Number.isInteger(stageNum) || stageNum < 0) return json(400, { error: 'Invalid stage' });
      const body = parseBody(event);
      if (!body) return json(400, { error: 'Invalid JSON' });
      const item = { ...body, stage: stageNum, updatedAt: new Date().toISOString() };
      await ddb.send(new PutCommand({ TableName: STAGES_TABLE, Item: item }));
      return json(200, item);
    }

    // Lessons (RBAC-filtered read & permission-checked write)
    if (routeKey === 'GET /api/lessons') {
      const me = email ? await getMember(email) : null;
      if (me?.role === 'admin') {
        const res = await ddb.send(new ScanCommand({ TableName: LESSONS_TABLE }));
        return json(200, { lessons: res.Items || [] });
      }
      if (me?.role === 'mod') {
        const res = await ddb.send(
          new QueryCommand({
            TableName: LESSONS_TABLE,
            IndexName: 'OwnerEmailIndex',
            KeyConditionExpression: 'ownerEmail = :e',
            ExpressionAttributeValues: { ':e': email },
          }),
        );
        return json(200, { lessons: res.Items || [] });
      }
      const res = await ddb.send(new ScanCommand({ TableName: LESSONS_TABLE }));
      const today = todayIso();
      const publicLessons = (res.Items || []).filter(
        (l) => l.unlockDate <= today && l.passageRef && l.youtubeId,
      );
      return json(200, { lessons: publicLessons });
    }

    if (routeKey === 'PUT /api/lessons/{id}') {
      const me = await getMember(email);
      if (!me) return json(403, { error: 'Team member required' });
      const id = event?.pathParameters?.id;
      if (!id) return json(400, { error: 'Missing lesson id' });
      const body = parseBody(event);
      if (!body) return json(400, { error: 'Invalid JSON' });

      const existingRes = await ddb.send(new GetCommand({ TableName: LESSONS_TABLE, Key: { id } }));
      const existing = existingRes.Item;
      const perms = me.role === 'admin' ? ADMIN_PERMS : me.permissions || DEFAULT_MOD_PERMS;

      if (!existing && !perms.canAddLessons) {
        return json(403, { error: 'Permission denied: canAddLessons' });
      }
      if (existing && me.role !== 'admin' && existing.ownerEmail !== email) {
        return json(403, { error: 'Cannot edit another moderator lesson' });
      }

      const next = { ...(existing || { id, ownerEmail: email }) };
      if (perms.canEditInfoAndSchedule) {
        for (const k of ['topic', 'book', 'principleCode', 'chapterId', 'passageRef', 'unlockDate', 'stage', 'index']) {
          if (body[k] !== undefined) next[k] = body[k];
        }
      }
      if (me.role === 'admin' && body.ownerEmail !== undefined) {
        next.ownerEmail = String(body.ownerEmail).toLowerCase();
      }
      if (perms.canEditVideo) {
        for (const k of ['youtubeId', 'youtubeUrl', 'vttPath', 'videoTitle', 'videoDurationSec']) {
          if (body[k] !== undefined) next[k] = body[k];
        }
      }
      if (perms.canEditQuestions) {
        for (const k of ['studyQuestions', 'videoQuestions']) {
          if (body[k] !== undefined) next[k] = body[k];
        }
      }
      next.updatedAt = new Date().toISOString();

      await ddb.send(new PutCommand({ TableName: LESSONS_TABLE, Item: next }));
      return json(200, next);
    }

    // Learner Progress
    if (routeKey === 'GET /api/progress') {
      if (!email) return json(401, { error: 'Unauthorized' });
      const res = await ddb.send(
        new QueryCommand({
          TableName: PROGRESS_TABLE,
          KeyConditionExpression: 'userEmail = :e',
          ExpressionAttributeValues: { ':e': email },
        }),
      );
      return json(200, { items: res.Items || [] });
    }

    if (routeKey === 'PUT /api/progress') {
      if (!email) return json(401, { error: 'Unauthorized' });
      const body = parseBody(event);
      if (!body || !body.itemKey) return json(400, { error: 'itemKey required' });
      const item = {
        ...body,
        userEmail: email,
        updatedAt: new Date().toISOString(),
      };
      await ddb.send(new PutCommand({ TableName: PROGRESS_TABLE, Item: item }));
      return json(200, item);
    }

    return json(404, { error: `Route not found: ${routeKey}` });
  } catch (err) {
    console.error(err);
    return json(500, { error: 'Internal server error' });
  }
}
