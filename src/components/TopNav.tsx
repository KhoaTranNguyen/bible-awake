import { useEffect, useRef, useState } from 'react';
import {
  Lock,
  SlidersHorizontal,
  User,
  LogOut,
} from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { useAuth } from '../context/AuthContext';
import { CURRICULUM_TOTAL_LESSONS } from '../data/curriculumTemplate';
import {
  canBypassLessonLock,
  countCompletedLessons,
  getCurriculumLessonProgress,
} from '../lib/progress';
import { getAllMergedLessons, useAdminStore } from '../store/useAdminStore';
import { PilgrimAvatar } from './PilgrimAvatar';
import { BrandLogo } from './BrandLogo';

interface TopNavProps {
  rightSlot?: React.ReactNode;
}

const NAV_ITEMS = [
  { to: '/roadmap', label: 'Lộ trình' },
  { to: '/study', label: 'Quan sát' },
  { to: '/video', label: 'Suy ngẫm & Áp dụng' },
  { to: '/ending', label: 'Kết bài' },
];

export function TopNav({ rightSlot }: TopNavProps) {
  const {
    profile,
    activeLessonId,
    answers,
    videoAnswers,
    completedVideoIds,
    submittedVideoIds,
  } = useAppStore();
  const { isStaff, role, name, email, adminPreviewAsLearner, signOut } = useAuth();
  const overrides = useAdminStore((s) => s.overrides);
  const customLessons = useAdminStore((s) => s.customLessons);
  const ownerGroupEmails = useAdminStore((s) => s.ownerGroupEmails);
  const navigate = useNavigate();
  const location = useLocation();
  const isProfile = location.pathname === '/profile';

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [menuOpen]);

  const viewer = {
    role:
      (role === 'admin' || role === 'mod') && adminPreviewAsLearner
        ? ('learner' as const)
        : role,
    name,
  };
  const mergedLessons = getAllMergedLessons(overrides, customLessons, ownerGroupEmails);
  const activeMergedLesson =
    mergedLessons.find((l) => l.id === activeLessonId) ?? mergedLessons[0];
  const activeMergedProg = activeMergedLesson
    ? getCurriculumLessonProgress(
        activeMergedLesson,
        answers,
        completedVideoIds,
        undefined,
        viewer,
        overrides,
        mergedLessons,
        videoAnswers,
      )
    : null;
  const isStudyLocked = activeMergedProg ? !activeMergedProg.unlocked : false;
  const isVideoLocked = activeMergedLesson
    ? !canBypassLessonLock(activeMergedLesson, viewer) &&
      (isStudyLocked ||
        !activeMergedProg ||
        activeMergedProg.studyTotal === 0 ||
        activeMergedProg.studyDone < activeMergedProg.studyTotal)
    : false;
  const isEndingLocked = activeMergedLesson
    ? !canBypassLessonLock(activeMergedLesson, viewer) &&
      !submittedVideoIds.includes(activeMergedLesson.videoId) &&
      !activeMergedProg?.videoDone
    : false;
  const completedCount = countCompletedLessons(
    answers,
    completedVideoIds,
    overrides,
    videoAnswers,
    mergedLessons,
  );

  const displayName = name || profile.displayName || profile.characterName || 'Người học';
  const displayEmail = email || profile.email || '';
  const roleLabel = role === 'admin' ? 'Admin' : role === 'mod' ? 'Mod' : 'Học viên';

  const handleSignOut = () => {
    setMenuOpen(false);
    signOut();
    navigate('/');
  };

  return (
    <header
      className="sticky top-0 z-30 h-12 border-b backdrop-blur-md transition-colors"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 92%, transparent)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="h-full max-w-[1440px] mx-auto px-3.5 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={() => navigate('/roadmap')}
          aria-label="BibleAwake Tân Phú — Về Lộ trình"
          className="shrink-0 cursor-pointer hover:opacity-85 transition-opacity"
        >
          <BrandLogo size="sm" />
        </button>

        {/* Center 3-page navigation (desktop/tablet; mobile uses MobileBottomNav) */}
        <nav className="hidden md:flex items-center gap-7 h-full" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className="relative h-full flex items-center text-[13px] font-medium whitespace-nowrap transition-colors"
              style={({ isActive }) => ({
                color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
              })}
            >
              {({ isActive }) => (
                <>
                  <span className="inline-flex items-center gap-1">
                    {item.label}
                    {((item.to === '/study' && isStudyLocked) ||
                      (item.to === '/video' && isVideoLocked) ||
                      (item.to === '/ending' && isEndingLocked)) && (
                      <Lock size={11} strokeWidth={2} style={{ color: 'var(--text-subtle)' }} />
                    )}
                  </span>
                  {isActive && (
                    <span
                      className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Right compact controls (larger mobile tap targets, calmer spacing on 360-390px) */}
        <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
          {rightSlot}

          {isStaff && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              title="Quản lý lộ trình, câu hỏi & video"
              aria-label="Mở trang quản trị"
              className="h-8 md:h-[30px] px-2.5 sm:px-3 rounded-xl border-[1.5px] inline-flex items-center gap-1.5 text-[12px] font-semibold cursor-pointer active:translate-y-0.5 transition-all whitespace-nowrap hover:opacity-90"
              style={
                location.pathname === '/admin'
                  ? {
                      backgroundColor: 'var(--accent)',
                      borderColor: 'var(--accent-lip)',
                      color: 'var(--accent-ink)',
                      boxShadow: '0 2px 0 var(--accent-lip)',
                    }
                  : {
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent)',
                      boxShadow: '0 2px 0 color-mix(in srgb, var(--accent) 26%, transparent)',
                    }
              }
            >
              <SlidersHorizontal size={14} strokeWidth={2.2} />
              <span>Quản trị</span>
            </button>
          )}

          {/* Avatar trigger + Quick Account Popover (desktop only; mobile merges avatar into MobileBottomNav "Hồ sơ") */}
          <div ref={menuRef} className="hidden md:flex relative items-center">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              title={`${displayName} — Tài khoản`}
              aria-label="Mở menu tài khoản"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className="w-8 h-8 md:w-7 md:h-7 rounded-full overflow-hidden flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
              style={{
                backgroundColor: 'var(--bg-panel)',
                border:
                  isProfile || menuOpen
                    ? '2px solid var(--accent)'
                    : '1.5px solid var(--border-subtle)',
              }}
            >
              <PilgrimAvatar outfit={profile.outfit} size={28} compact showShadow={false} />
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label="Menu tài khoản"
                className="absolute right-0 top-10 w-64 rounded-2xl border overflow-hidden z-50"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  boxShadow: 'var(--shadow-card)',
                }}
              >
                  {/* Group 1: Identity Header */}
                  <div className="p-4 flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-full overflow-hidden flex items-center justify-center shrink-0 border"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor:
                          role === 'admin'
                            ? 'var(--accent)'
                            : role === 'mod'
                              ? 'var(--sage)'
                              : 'var(--border-subtle)',
                      }}
                    >
                      <PilgrimAvatar outfit={profile.outfit} size={36} compact showShadow={false} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="text-[13.5px] font-semibold truncate"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {displayName}
                        </span>
                        <span
                          className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0"
                          style={{
                            backgroundColor:
                              role === 'admin'
                                ? 'var(--accent-soft)'
                                : role === 'mod'
                                  ? 'var(--sage-soft)'
                                  : 'var(--bg-panel)',
                            color:
                              role === 'admin'
                                ? 'var(--accent)'
                                : role === 'mod'
                                  ? 'var(--sage)'
                                  : 'var(--text-muted)',
                          }}
                        >
                          {roleLabel}
                        </span>
                      </div>
                      {displayEmail && (
                        <p
                          className="font-mono-ref text-[11px] truncate mt-0.5"
                          style={{ color: 'var(--text-subtle)' }}
                        >
                          {displayEmail}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Group 2: Quick Navigation */}
                  <div
                    className="border-t py-1.5 px-2 space-y-0.5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        navigate('/profile');
                      }}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-[13px] font-medium cursor-pointer transition-colors hover:opacity-85"
                      style={{
                        backgroundColor: isProfile ? 'var(--bg-panel)' : 'transparent',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span className="inline-flex items-center gap-2">
                        <User size={14} style={{ color: 'var(--text-muted)' }} />
                        Hồ sơ &amp; Cài đặt
                      </span>
                      <span
                        className="font-mono-ref text-[10.5px] px-1.5 py-0.5 rounded-full"
                        style={{ color: 'var(--sage)', backgroundColor: 'var(--sage-soft)' }}
                      >
                        {completedCount}/{CURRICULUM_TOTAL_LESSONS}
                      </span>
                    </button>

                    {isStaff && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          navigate('/admin');
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-[13px] font-medium cursor-pointer transition-colors hover:opacity-85"
                        style={{
                          backgroundColor:
                            location.pathname === '/admin' ? 'var(--bg-panel)' : 'transparent',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <SlidersHorizontal size={14} style={{ color: 'var(--accent)' }} />
                        Quản trị lộ trình
                      </button>
                    )}
                  </div>

                  {/* Group 3: Session (separated) */}
                  <div
                    className="border-t py-1.5 px-2"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-[13px] font-medium cursor-pointer transition-colors hover:opacity-85"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <LogOut size={14} />
                      Đăng xuất
                    </button>
                  </div>
                </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
