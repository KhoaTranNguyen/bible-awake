import { useState, type FormEvent } from 'react';
import { Crown, Mail, Plus, ShieldCheck, Trash2, UserCheck } from 'lucide-react';
import { PilgrimAvatar } from './PilgrimAvatar';
import {
  useTeamStore,
  type ModPermissions,
  type TeamMember,
} from '../store/useTeamStore';

const PERM_LABELS: { key: keyof ModPermissions; label: string; desc: string }[] = [
  { key: 'canEditQuestions', label: 'Sửa câu hỏi', desc: 'Mặc định bật cho mọi Mod' },
  { key: 'canAddLessons', label: 'Thêm bài / chặng', desc: 'Tạo bài và chặng mới' },
  { key: 'canEditInfoAndSchedule', label: 'Sửa thông tin & lịch', desc: 'Chủ đề, sách, đoạn, ngày mở' },
  { key: 'canEditVideo', label: 'Thêm/sửa video & CC', desc: 'Gắn link YouTube & phụ đề' },
];

export function TeamPermissionsPanel() {
  const {
    members,
    currentMemberId,
    addMod,
    removeMember,
    togglePermission,
    grantAdmin,
    transferAdmin,
  } = useTeamStore();

  const currentUser = members.find((m) => m.id === currentMemberId) ?? members[0];
  const isAdmin = currentUser?.role === 'admin';

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const res = addMod(newName, newEmail);
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error ?? 'Không thêm được Mod.' });
      return;
    }
    setNewName('');
    setNewEmail('');
    setFeedback({ kind: 'ok', text: 'Đã thêm Mod mới (mặc định chỉ thấy bài được phân công & sửa câu hỏi).' });
  };

  const handleRemove = (m: TeamMember) => {
    if (!window.confirm(`Xóa ${m.name} (${m.email}) khỏi nhóm biên soạn?`)) return;
    const res = removeMember(m.id);
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error ?? 'Không thể xóa thành viên.' });
    } else {
      setFeedback({ kind: 'ok', text: `Đã xóa ${m.name}.` });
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
        <div className="flex items-center gap-2">
          <Mail size={15} style={{ color: 'var(--accent)' }} />
          <h2 className="font-serif-bible text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
            Thêm Mod bằng Gmail
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Tên (vd: Minh)"
            className="sm:col-span-4 px-3 py-2 rounded-xl border text-[13px] outline-none"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          <input
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="ten@gmail.com"
            className="sm:col-span-5 px-3 py-2 rounded-xl border text-[13px] outline-none"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          <button
            type="submit"
            className="sm:col-span-3 tactile-btn inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-semibold cursor-pointer whitespace-nowrap"
          >
            <Plus size={14} />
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
          Lưu ý bản prototype: dữ liệu phân quyền &amp; đăng nhập Gmail đang mô phỏng local (`localStorage`). Khi gắn backend (Supabase/Firebase Google OAuth), toàn bộ luật kiểm tra quyền giữ nguyên.
        </p>
      </form>

      {/* Members & Per-Mod Permission Toggles */}
      <div className="space-y-3">
        {members.map((m) => {
          const isSelf = m.id === currentMemberId;
          const isMemberAdmin = m.role === 'admin';
          return (
            <div
              key={m.id}
              className="rounded-2xl border p-4 sm:p-5 space-y-3.5"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: isMemberAdmin ? 'var(--accent)' : 'var(--border-subtle)',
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
                          onClick={() => {
                            if (window.confirm(`Cấp thêm quyền Admin cho ${m.name}?`)) {
                              grantAdmin(m.id);
                            }
                          }}
                          className="text-[11px] font-medium px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-80"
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
                          onClick={() => {
                            if (
                              window.confirm(
                                `Chuyển quyền Admin cho ${m.name}? Tài khoản của bạn sẽ trở thành Mod.`,
                              )
                            ) {
                              transferAdmin(m.id);
                            }
                          }}
                          className="text-[11px] font-semibold px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-80"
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
                      onClick={() => handleRemove(m)}
                      title={`Xóa ${m.name}`}
                      className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-80"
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
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
                  {PERM_LABELS.map((p) => {
                    const enabled = m.permissions[p.key];
                    return (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => togglePermission(m.id, p.key)}
                        className="text-left px-3 py-2 rounded-xl border cursor-pointer transition-colors"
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
                            {enabled ? 'BẬT' : 'TẮT'}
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
        })}
      </div>
    </section>
  );
}
