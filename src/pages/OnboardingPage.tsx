import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, LogOut } from 'lucide-react';
import { PilgrimAvatar } from '../components/PilgrimAvatar';
import { BrandLogo } from '../components/BrandLogo';
import { useAppStore } from '../store/useAppStore';
import { useAuth } from '../context/AuthContext';
import { isAwsConfigured } from '../lib/awsAuth';
import { awsApi, isAwsApiConfigured } from '../lib/apiClient';
import { YOUTH_GROUP_KEYS, useYouthGroupStore } from '../lib/youthGroups';
import type { YouthGroupId } from '../types';

export function OnboardingPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const { profile, updateProfile } = useAppStore();
  const groupNames = useYouthGroupStore((s) => s.names);
  const hydrateGroups = useYouthGroupStore((s) => s.hydrateFromRemote);

  useEffect(() => {
    hydrateGroups();
  }, [hydrateGroups]);

  const [lastName, setLastName] = useState(profile.lastName ?? '');
  const [firstName, setFirstName] = useState(profile.firstName ?? '');
  const [birthday, setBirthday] = useState(profile.birthday ?? '');
  const [youthGroup, setYouthGroup] = useState<YouthGroupId>(profile.youthGroup ?? '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showBackPrompt, setShowBackPrompt] = useState(false);
  const dirtyRef = useRef(false);

  useEffect(() => {
    const onPageShow = () => setSubmitting(false);
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  useEffect(() => {
    if (auth.loading || !auth.isAuthenticated) return;
    window.history.pushState({ onboardingGuard: true }, '', window.location.href);
    const onPopState = () => {
      window.history.pushState({ onboardingGuard: true }, '', window.location.href);
      setShowBackPrompt(true);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [auth.loading, auth.isAuthenticated]);

  useEffect(() => {
    if (dirtyRef.current) return;
    setLastName(profile.lastName ?? '');
    setFirstName(profile.firstName ?? '');
    setBirthday(profile.birthday ?? '');
    setYouthGroup(profile.youthGroup ?? '');
  }, [profile.lastName, profile.firstName, profile.birthday, profile.youthGroup]);

  if (auth.loading) {
    return (
      <div
        className="min-h-dvh flex items-center justify-center text-sm"
        style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-muted)' }}
      >
        Đang tải thông tin...
      </div>
    );
  }
  if (!auth.isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  if (auth.role === 'admin') {
    return <Navigate to="/roadmap" replace />;
  }
  if (profile.onboardingCompleted && !submitting) {
    return <Navigate to="/roadmap" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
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

    setSubmitting(true);
    setError(null);
    try {
      const fullName = `${ln} ${fn}`.trim();
      if (isAwsConfigured && isAwsApiConfigured) {
        await awsApi.saveProgress({
          itemKey: 'PROFILE',
          lastName: ln,
          firstName: fn,
          birthday,
          youthGroup,
          displayName: fullName,
          characterName: fullName,
          onboardingCompleted: true,
        });
        if (auth.isStaff) {
          await awsApi.updateMe({ name: fullName, outfit: profile.outfit });
        }
      }

      updateProfile({
        lastName: ln,
        firstName: fn,
        birthday,
        youthGroup,
        displayName: fullName,
        characterName: fullName,
        onboardingCompleted: true,
      });

      navigate('/roadmap', { replace: true });
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Không thể lưu thông tin lúc này. Vui lòng thử lại.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-dvh flex flex-col items-center justify-center px-4 py-10"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center gap-2">
          <BrandLogo size="md" className="mb-1" />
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
          {auth.email && (
            <p
              className="font-mono-ref text-[11.5px] px-3 py-1 rounded-full border"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-muted)',
              }}
            >
              Đang đăng nhập: {auth.email}
            </p>
          )}
        </div>

        {showBackPrompt && (
          <div
            className="rounded-2xl border p-4 space-y-3 text-center"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--accent)',
            }}
          >
            <p className="text-[13px] font-medium" style={{ color: 'var(--text-primary)' }}>
              Bạn chưa hoàn tất thông tin cá nhân. Bạn muốn đăng xuất để đổi tài khoản hay tiếp tục nhập?
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setShowBackPrompt(false)}
                className="tactile-btn px-4 py-1.5 rounded-full text-[12.5px] font-semibold cursor-pointer"
              >
                Tiếp tục nhập
              </button>
              <button
                type="button"
                onClick={() => auth.signOut()}
                className="tactile-pill inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[12.5px] font-medium cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <LogOut size={13} />
                Đăng xuất &amp; về trang chủ
              </button>
            </div>
          </div>
        )}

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
                  dirtyRef.current = true;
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
                  dirtyRef.current = true;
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
                onChange={(e) => {
                  dirtyRef.current = true;
                  setBirthday(e.target.value);
                }}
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
                  dirtyRef.current = true;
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
                {YOUTH_GROUP_KEYS.map((g) => (
                  <option key={g} value={g}>
                    {groupNames[g]}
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
            disabled={submitting}
            className="tactile-btn w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-[14px] font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {submitting ? 'Đang lưu...' : 'Bắt đầu hành trình'}
            <ArrowRight size={16} strokeWidth={2.2} />
          </button>

          <button
            type="button"
            onClick={() => auth.signOut()}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-[12.5px] font-medium cursor-pointer hover:opacity-75 transition-opacity"
            style={{ color: 'var(--text-muted)' }}
          >
            <LogOut size={13} />
            Quay lại · Đăng xuất / Đổi tài khoản
          </button>
        </form>
      </div>
    </div>
  );
}
