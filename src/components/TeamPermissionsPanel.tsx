import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Crown, Loader2, Mail, Plus, RefreshCw, ShieldCheck, Trash2, UserCheck } from 'lucide-react';
import { PilgrimAvatar } from './PilgrimAvatar';
import { useAuth } from '../context/AuthContext';
import { isAwsConfigured } from '../lib/awsAuth';
import { awsApi, isAwsApiConfigured } from '../lib/apiClient';
import {
  DEFAULT_MOD_PERMISSIONS,
  useTeamStore,
  type ModPermissions,
  type TeamMember,
} from '../store/useTeamStore';
import type { OutfitId } from '../types';

const OUTFIT_CYCLE: OutfitId[] = ['bronze', 'sage', 'indigo', 'linen'];

const PERM_LABELS: { key: keyof ModPermissions; label: string; desc: string }[] = [
  { key: 'canEditQuestions', label: 'Sửa câu hỏi', desc: 'Mặc định bật cho mọi Mod' },
  { key: 'canAddLessons', label: 'Thêm bài / chặng', desc: 'Tạo bài và chặng mới' },
  { key: 'canEditInfoAndSchedule', label: 'Sửa thông tin & lịch', desc: 'Chủ đề, sách, đoạn, ngày mở' },
  { key: 'canEditVideo', label: 'Thêm/sửa video & CC', desc: 'Gắn link YouTube & phụ đề' },
  { key: 'canViewLearners', label: 'Xem học viên', desc: 'Quản lý danh sách & nhóm' },
];

const useRemoteTeam = isAwsConfigured && isAwsApiConfigured;

interface DisplayTeamMember extends TeamMember {
  status?: 'active' | 'pending';
}

function normalizeRemoteMember(raw: Record<string, unknown>, idx: number): DisplayTeamMember {
  const email = String(raw.email ?? '').toLowerCase();
  const permsRaw = (raw.permissions as Partial<ModPermissions> | undefined) ?? {};
  const rawName = typeof raw.name === 'string' ? raw.name.trim() : '';
  const status: 'active' | 'pending' = raw.status === 'pending' || !rawName ? 'pending' : 'active';
  return {
    id: email || `remote-${idx}`,
    name: rawName || email.split('@')[0] || 'Chờ đăng nhập',
    email,
    status,
    role: raw.role === 'admin' ? 'admin' : 'mod',
    outfit: (raw.outfit as OutfitId) ?? OUTFIT_CYCLE[idx % OUTFIT_CYCLE.length],
    permissions: {
      canEditQuestions: Boolean(permsRaw.canEditQuestions ?? DEFAULT_MOD_PERMISSIONS.canEditQuestions),
      canAddLessons: Boolean(permsRaw.canAddLessons ?? DEFAULT_MOD_PERMISSIONS.canAddLessons),
      canEditInfoAndSchedule: Boolean(
        permsRaw.canEditInfoAndSchedule ?? DEFAULT_MOD_PERMISSIONS.canEditInfoAndSchedule,
      ),
      canEditVideo: Boolean(permsRaw.canEditVideo ?? DEFAULT_MOD_PERMISSIONS.canEditVideo),
      canViewLearners: Boolean(
        permsRaw.canViewLearners ?? DEFAULT_MOD_PERMISSIONS.canViewLearners,
      ),
    },
    addedAt: Number(raw.addedAt ?? Date.now()),
  };
}

export function TeamPermissionsPanel() {
  const auth = useAuth();
  const localStore = useTeamStore();
  const [remoteMembers, setRemoteMembers] = useState<DisplayTeamMember[]>([]);
  const [loadingRemote, setLoadingRemote] = useState(useRemoteTeam);
  const [mutatingKey, setMutatingKey] = useState<string | null>(null);

  const [newEmail, setNewEmail] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const fetchRemoteTeam = useCallback(async () => {
    if (!useRemoteTeam) return;
    setLoadingRemote(true);
    try {
      const res = await awsApi.listTeam();
      const list = ((res.members ?? []) as Record<string, unknown>[])
        .map(normalizeRemoteMember)
        .sort((a, b) => (a.role === b.role ? a.addedAt - b.addedAt : a.role === 'admin' ? -1 : 1));
      setRemoteMembers(list);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không tải được danh sách phân quyền từ DynamoDB.',
      });
    } finally {
      setLoadingRemote(false);
    }
  }, []);

  useEffect(() => {
    if (useRemoteTeam && auth.role === 'admin') {
      fetchRemoteTeam();
    } else if (useRemoteTeam) {
      setLoadingRemote(false);
    }
  }, [auth.role, fetchRemoteTeam]);

  const members: DisplayTeamMember[] = useRemoteTeam ? remoteMembers : localStore.members;
  const currentEmail = (useRemoteTeam ? auth.email : null)?.toLowerCase() ?? null;
  const currentUser = useRemoteTeam
    ? members.find((m) => m.email.toLowerCase() === currentEmail) ?? {
        id: currentEmail ?? 'me',
        name: auth.name ?? currentEmail?.split('@')[0] ?? 'Admin',
        email: currentEmail ?? '',
        role: auth.role === 'admin' ? 'admin' : 'mod',
      }
    : (localStore.members.find((m) => m.id === localStore.currentMemberId) ?? localStore.members[0]);
  const isAdmin = useRemoteTeam ? auth.role === 'admin' : currentUser?.role === 'admin';

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (useRemoteTeam) {
      const email = newEmail.trim().toLowerCase();
      if (!/^[^\s@]+@gmail\.com$/i.test(email)) {
        setFeedback({ kind: 'err', text: 'Vui lòng nhập địa chỉ @gmail.com hợp lệ.' });
        return;
      }
      setMutatingKey('add');
      try {
        const outfit = OUTFIT_CYCLE[remoteMembers.length % OUTFIT_CYCLE.length];
        await awsApi.addMod({ name: '', email, outfit });
        setNewEmail('');
        await fetchRemoteTeam();
        setFeedback({
          kind: 'ok',
          text: `Đã mời ${email} làm Mod. Tên sẽ tự lấy từ Profile/Google khi đăng nhập lần đầu.`,
        });
      } catch (err) {
        setFeedback({
          kind: 'err',
          text: err instanceof Error ? err.message : 'Không thêm được Mod.',
        });
      } finally {
        setMutatingKey(null);
      }
      return;
    }

    const fallbackName = newEmail.trim().split('@')[0] || 'Mod';
    const res = localStore.addMod(fallbackName, newEmail);
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error ?? 'Không thêm được Mod.' });
      return;
    }
    setNewEmail('');
    setFeedback({ kind: 'ok', text: 'Đã thêm Mod mới (mặc định chỉ sửa câu hỏi).' });
  };

  const handleRemove = async (m: TeamMember) => {
    if (!window.confirm(`Xóa ${m.name} (${m.email}) khỏi nhóm biên soạn?`)) return;
    setFeedback(null);

    if (useRemoteTeam) {
      setMutatingKey(`del:${m.email}`);
      try {
        await awsApi.deleteMember(m.email);
        await fetchRemoteTeam();
        setFeedback({ kind: 'ok', text: `Đã xóa ${m.name} (${m.email}).` });
      } catch (err) {
        setFeedback({
          kind: 'err',
          text: err instanceof Error ? err.message : 'Không thể xóa thành viên.',
        });
      } finally {
        setMutatingKey(null);
      }
      return;
    }

    const res = localStore.removeMember(m.id);
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error ?? 'Không thể xóa thành viên.' });
    } else {
      setFeedback({ kind: 'ok', text: `Đã xóa ${m.name}.` });
    }
  };

  const handleTogglePerm = async (m: TeamMember, key: keyof ModPermissions) => {
    if (!useRemoteTeam) {
      localStore.togglePermission(m.id, key);
      return;
    }
    setMutatingKey(`perm:${m.email}:${key}`);
    setFeedback(null);
    const nextValue = !m.permissions[key];
    try {
      await awsApi.updateMember(m.email, { permissions: { [key]: nextValue } });
      await fetchRemoteTeam();
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không cập nhật được quyền.',
      });
    } finally {
      setMutatingKey(null);
    }
  };

  const handleGrantAdmin = async (m: TeamMember) => {
    if (!window.confirm(`Cấp thêm quyền Admin cho ${m.name}?`)) return;
    if (!useRemoteTeam) {
      localStore.grantAdmin(m.id);
      return;
    }
    setMutatingKey(`grant:${m.email}`);
    setFeedback(null);
    try {
      await awsApi.updateMember(m.email, { role: 'admin' });
      await fetchRemoteTeam();
      setFeedback({ kind: 'ok', text: `Đã cấp quyền Admin cho ${m.name}.` });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không cấp được quyền Admin.',
      });
    } finally {
      setMutatingKey(null);
    }
  };

  const handleTransferAdmin = async (m: TeamMember) => {
    if (!window.confirm(`Chuyển quyền Admin cho ${m.name}? Tài khoản của bạn sẽ trở thành Mod.`)) {
      return;
    }
    if (!useRemoteTeam) {
      localStore.transferAdmin(m.id);
      return;
    }
    setMutatingKey(`transfer:${m.email}`);
    setFeedback(null);
    try {
      await awsApi.updateMember(m.email, { transferAdmin: true });
      window.location.reload();
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không chuyển được quyền Admin.',
      });
      setMutatingKey(null);
    }
  };

  if (!isAdmin) {
    return (
      <div
        className="rounded-2xl border p-8 text-center space-y-2"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <ShieldCheck size={24} className="mx-auto" style={{ color: 'var(--text-subtle)' }} />
        <p className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>
          Chỉ Admin mới truy cập mục Phân quyền
        </p>
        <p className="text-[12.5px]" style={{ color: 'var(--text-muted)' }}>
          Bạn đang đăng nhập với quyền <strong>Mod ({currentUser.name})</strong>.
        </p>
      </div>
    );
  }

  return (
    <section className="space-y-5">
      {/* Add Mod by Gmail */}
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border p-5 space-y-3"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mail size={15} style={{ color: 'var(--accent)' }} />
            <h2 className="font-serif-bible text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              Thêm Mod bằng Gmail
            </h2>
          </div>
          {useRemoteTeam && (
            <button
              type="button"
              disabled={loadingRemote}
              onClick={fetchRemoteTeam}
              className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-muted)',
              }}
            >
              <RefreshCw size={11} className={loadingRemote ? 'animate-spin' : ''} />
              Làm mới
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="ten@gmail.com"
            className="sm:col-span-9 px-3 py-2 rounded-xl border text-[13px] outline-none"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          <button
            type="submit"
            disabled={mutatingKey === 'add'}
            className="sm:col-span-3 tactile-btn inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            {mutatingKey === 'add' ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            Thêm Mod
          </button>
        </div>

        {feedback && (
          <p
            className="text-[12px] px-3 py-2 rounded-xl border"
            style={{
              backgroundColor: feedback.kind === 'ok' ? 'var(--sage-soft)' : 'var(--accent-soft)',
              borderColor: feedback.kind === 'ok' ? 'var(--sage)' : 'var(--accent)',
              color: feedback.kind === 'ok' ? 'var(--sage)' : 'var(--accent)',
            }}
          >
            {feedback.text}
          </p>
        )}

        <p className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
          {useRemoteTeam
            ? 'Đang đồng bộ trực tiếp với AWS DynamoDB (TeamMembersTable). Mọi thay đổi áp dụng ngay khi thành viên đăng nhập Gmail.'
            : 'Chế độ local prototype: dữ liệu phân quyền lưu tạm trong localStorage.'}
        </p>
      </form>

      {/* Members & Per-Mod Permission Toggles */}
      <div className="space-y-3">
        {loadingRemote && members.length === 0 ? (
          <div
            className="rounded-2xl border p-8 flex items-center justify-center gap-2 text-[13px]"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            <Loader2 size={15} className="animate-spin" />
            Đang tải danh sách thành viên từ DynamoDB...
          </div>
        ) : (
          members.map((m) => {
            const isSelf = useRemoteTeam
              ? m.email.toLowerCase() === currentEmail
              : m.id === localStore.currentMemberId;
            const isMemberAdmin = m.role === 'admin';
            const rowBusy =
              mutatingKey === `del:${m.email}` ||
              mutatingKey === `grant:${m.email}` ||
              mutatingKey === `transfer:${m.email}`;
            return (
              <div
                key={m.id}
                className="rounded-2xl border p-4 sm:p-5 space-y-3.5"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: isMemberAdmin ? 'var(--accent)' : 'var(--border-subtle)',
                  opacity: rowBusy ? 0.7 : 1,
                }}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-11 h-11 rounded-full overflow-hidden flex items-center justify-center shrink-0 border"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: isMemberAdmin ? 'var(--accent)' : 'var(--border-subtle)',
                      }}
                    >
                      <PilgrimAvatar outfit={m.outfit ?? 'sage'} size={40} compact showShadow={false} />
                    </div>
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {m.name}
                        </span>
                        <span
                          className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: isMemberAdmin ? 'var(--accent-soft)' : 'var(--bg-panel)',
                            color: isMemberAdmin ? 'var(--accent)' : 'var(--text-muted)',
                          }}
                        >
                          {isMemberAdmin ? <Crown size={10} /> : <UserCheck size={10} />}
                          {isMemberAdmin ? 'Admin' : 'Mod'}
                        </span>
                        {isSelf && (
                          <span className="text-[10px]" style={{ color: 'var(--sage)' }}>
                            (Bạn)
                          </span>
                        )}
                        {m.status === 'pending' && (
                          <span
                            className="text-[10px] font-mono-ref px-2 py-0.5 rounded-full border"
                            style={{
                              backgroundColor: 'var(--bg-panel)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-subtle)',
                            }}
                          >
                            Chờ đăng nhập
                          </span>
                        )}
                      </div>
                      <p className="font-mono-ref text-[11.5px]" style={{ color: 'var(--text-muted)' }}>
                        {m.email}
                      </p>
                    </div>
                  </div>

                  {!isSelf && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {!isMemberAdmin && (
                        <>
                          <button
                            type="button"
                            disabled={rowBusy}
                            onClick={() => handleGrantAdmin(m)}
                            className="text-[11px] font-medium px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-80 disabled:opacity-50"
                            style={{
                              backgroundColor: 'var(--bg-panel)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            Thêm Admin
                          </button>
                          <button
                            type="button"
                            disabled={rowBusy}
                            onClick={() => handleTransferAdmin(m)}
                            className="text-[11px] font-semibold px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-80 disabled:opacity-50"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              borderColor: 'var(--accent)',
                              color: 'var(--accent)',
                            }}
                          >
                            Chuyển Admin
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={rowBusy}
                        onClick={() => handleRemove(m)}
                        title={`Xóa ${m.name}`}
                        className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-80 disabled:opacity-50"
                        style={{
                          backgroundColor: 'var(--bg-panel)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <Trash2 size={11} />
                        Xóa
                      </button>
                    </div>
                  )}
                </div>

                {isMemberAdmin ? (
                  <p className="text-[12px]" style={{ color: 'var(--sage)' }}>
                    Toàn quyền xem tất cả bài học, quản lý chặng, nội dung, video và phân quyền thành viên.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 pt-1">
                    {PERM_LABELS.map((p) => {
                      const enabled = m.permissions[p.key];
                      const permBusy = mutatingKey === `perm:${m.email}:${p.key}`;
                      return (
                        <button
                          key={p.key}
                          type="button"
                          disabled={permBusy}
                          onClick={() => handleTogglePerm(m, p.key)}
                          className="text-left px-3 py-2 rounded-xl border cursor-pointer transition-colors disabled:opacity-60"
                          style={{
                            backgroundColor: enabled ? 'var(--sage-soft)' : 'var(--bg-panel)',
                            borderColor: enabled ? 'var(--sage)' : 'var(--border-subtle)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="text-[12px] font-semibold"
                              style={{ color: enabled ? 'var(--sage)' : 'var(--text-muted)' }}
                            >
                              {p.label}
                            </span>
                            <span
                              className="text-[10px] font-mono-ref font-semibold"
                              style={{ color: enabled ? 'var(--sage)' : 'var(--text-subtle)' }}
                            >
                              {permBusy ? '...' : enabled ? 'BẬT' : 'TẮT'}
                            </span>
                          </div>
                          <span className="text-[10.5px] block mt-0.5" style={{ color: 'var(--text-subtle)' }}>
                            {p.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
