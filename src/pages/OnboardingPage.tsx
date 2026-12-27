import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PilgrimAvatar } from '../components/PilgrimAvatar';
import { useAppStore } from '../store/useAppStore';
import { useAuth } from '../context/AuthContext';
import { isAwsConfigured } from '../lib/awsAuth';
import { awsApi, isAwsApiConfigured } from '../lib/apiClient';
import type { YouthGroupId } from '../types';

const YOUTH_GROUPS: YouthGroupId[] = ['A', 'B', 'C', 'D'];

export function OnboardingPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const { profile, updateProfile } = useAppStore();

  const [lastName, setLastName] = useState(profile.lastName ?? '');
  const [firstName, setFirstName] = useState(profile.firstName ?? '');
  const [birthday, setBirthday] = useState(profile.birthday ?? '');
  const [youthGroup, setYouthGroup] = useState<YouthGroupId>(profile.youthGroup ?? '');
  const [error, setError] = useState<string | null>(null);

  if (!auth.loading && !auth.isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ln = lastName.trim();
    const fn = firstName.trim();
    if (!ln || !fn) {
      setError('Vui lòng nhập đầy đủ Họ và Tên của bạn.');
      return;
    }
    if (!youthGroup) {
      setError('Vui lòng chọn Nhóm của bạn trong ban thanh niên.');
      return;
    }

    const fullName = `${ln} ${fn}`.trim();
    updateProfile({
      lastName: ln,
      firstName: fn,
      birthday,
      youthGroup,
      displayName: fullName,
      characterName: fullName,
      onboardingCompleted: true,
    });

    if (isAwsConfigured && isAwsApiConfigured && auth.isStaff) {
      awsApi.updateMe({ name: fullName, outfit: profile.outfit }).catch(() => {});
    }

    navigate('/roadmap', { replace: true });
  };

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4 py-10"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center gap-2">
          <PilgrimAvatar outfit={profile.outfit} size={108} />
          <p
            className="font-mono-ref text-[11px] uppercase tracking-[0.2em]"
            style={{ color: 'var(--accent)' }}
          >
            Chào mừng đến BibleAwake
          </p>
          <h1
            className="font-serif-bible text-2xl sm:text-3xl font-semibold tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            Hoàn tất thông tin của bạn
          </h1>
          <p className="text-[13.5px]" style={{ color: 'var(--text-muted)' }}>
            Mất chưa tới 30 giây để bắt đầu hành trình học Lời Chúa nhé!
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border p-6 space-y-4"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                Họ
              </span>
              <input
                type="text"
                value={lastName}
                onChange={(e) => {
                  setLastName(e.target.value);
                  setError(null);
                }}
                placeholder="Nguyễn"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border outline-none"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                Tên
              </span>
              <input
                type="text"
                value={firstName}
                onChange={(e) => {
                  setFirstName(e.target.value);
                  setError(null);
                }}
                placeholder="Khoa"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border outline-none"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                Ngày sinh
              </span>
              <input
                type="date"
                value={birthday}
                onChange={(e) => setBirthday(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border outline-none"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                Nhóm
              </span>
              <select
                value={youthGroup}
                onChange={(e) => {
                  setYouthGroup(e.target.value as YouthGroupId);
                  setError(null);
                }}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border outline-none cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="">Chọn nhóm...</option>
                {YOUTH_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    Nhóm {g}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {error && (
            <p
              className="text-[12.5px] px-3 py-2 rounded-xl border"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
              }}
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            className="tactile-btn w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-[14px] font-semibold cursor-pointer"
          >
            Bắt đầu hành trình
            <ArrowRight size={16} strokeWidth={2.2} />
          </button>
        </form>
      </div>
    </div>
  );
}
