import { useEffect, useRef, useState } from 'react';
import {
  Moon,
  Sun,
  BookOpen,
  Lock,
  SlidersHorizontal,
  User,
  LogOut,
  X,
} from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { useAuth } from '../context/AuthContext';
import { ROADMAP_LESSONS } from '../data/seedData';
import { CURRICULUM_TOTAL_LESSONS } from '../data/curriculumTemplate';
import { countCompletedLessons, getLessonProgress } from '../lib/progress';
import { PilgrimAvatar } from './PilgrimAvatar';

interface TopNavProps {
  rightSlot?: React.ReactNode;
}

const NAV_ITEMS = [
  { to: '/roadmap', label: 'Lộ trình' },
  { to: '/study', label: 'Đọc' },
  { to: '/video', label: 'Video' },
];

export function TopNav({ rightSlot }: TopNavProps) {
  const { theme, cycleTheme, profile, activeLessonId, answers, completedVideoIds } = useAppStore();
  const { isStaff, role, name, email, adminPreviewAsLearner, signOut } = useAuth();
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
    role: role === 'admin' && adminPreviewAsLearner ? ('learner' as const) : role,
    name,
  };
  const currentLesson =
    ROADMAP_LESSONS.find((l) => l.id === activeLessonId) ?? ROADMAP_LESSONS[0];
  const isVideoLocked = !getLessonProgress(currentLesson, answers, completedVideoIds, viewer).videoUnlocked;
  const completedCount = countCompletedLessons(answers, completedVideoIds);

  const displayName = name || profile.displayName || profile.characterName || 'Người học';
  const displayEmail = email || profile.email || '';
  const roleLabel = role === 'admin' ? 'Admin' : role === 'mod' ? 'Mod' : 'Học viên';

  const ThemeIcon = theme === 'dark' ? Sun : theme === 'sepia' ? BookOpen : Moon;
  const themeLabel = theme === 'light' ? 'Sáng' : theme === 'sepia' ? 'Giấy cũ' : 'Tối';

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
          className="font-serif-bible text-[13.5px] sm:text-sm font-semibold tracking-[0.06em] uppercase whitespace-nowrap shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
          style={{ color: 'var(--text-primary)' }}
        >
          BibleAwake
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
                    {item.to === '/video' && isVideoLocked && (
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
              title="Quản lý lộ trình & video (Admin/Mod)"
              aria-label="Mở trang quản trị"
              className="w-9 h-9 md:w-7 md:h-7 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:opacity-80"
              style={{
                color: location.pathname === '/admin' ? 'var(--accent)' : 'var(--text-muted)',
              }}
            >
              <SlidersHorizontal size={16} strokeWidth={1.8} className="md:w-[14px] md:h-[14px]" />
            </button>
          )}

          <button
            type="button"
            onClick={cycleTheme}
            title={`Chế độ màu: ${themeLabel} (bấm để đổi)`}
            aria-label={`Đổi giao diện, hiện tại: ${themeLabel}`}
            className="w-9 h-9 md:w-7 md:h-7 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:opacity-80"
            style={{ color: 'var(--text-muted)' }}
          >
            <ThemeIcon size={16} strokeWidth={1.7} className="md:w-[15px] md:h-[15px]" />
          </button>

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
              <>
                {/* Mobile backdrop */}
                <div
                  className="md:hidden fixed inset-0 z-40"
                  style={{ backgroundColor: 'rgba(15, 23, 42, 0.35)' }}
                  onClick={() => setMenuOpen(false)}
                />

                <div
                  role="menu"
                  aria-label="Menu tài khoản"
                  className="fixed inset-x-3 bottom-3 z-50 md:absolute md:inset-x-auto md:bottom-auto md:right-0 md:top-10 md:w-64 rounded-2xl border overflow-hidden"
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
                        borderColor: role === 'admin' ? 'var(--accent)' : 'var(--border-subtle)',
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
                              role === 'admin' ? 'var(--accent-soft)' : 'var(--bg-panel)',
                            color: role === 'admin' ? 'var(--accent)' : 'var(--text-muted)',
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
                    <button
                      type="button"
                      onClick={() => setMenuOpen(false)}
                      aria-label="Đóng menu"
                      className="md:hidden p-1 rounded-full cursor-pointer"
                      style={{ color: 'var(--text-subtle)' }}
                    >
                      <X size={16} />
                    </button>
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
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
