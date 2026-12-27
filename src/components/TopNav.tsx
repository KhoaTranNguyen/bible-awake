import { Moon, Sun, BookOpen, Lock, SlidersHorizontal } from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { useAuth } from '../context/AuthContext';
import { ROADMAP_LESSONS } from '../data/seedData';
import { getLessonProgress } from '../lib/progress';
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
  const { isStaff } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isProfile = location.pathname === '/profile';

  const currentLesson =
    ROADMAP_LESSONS.find((l) => l.id === activeLessonId) ?? ROADMAP_LESSONS[0];
  const isVideoLocked = !getLessonProgress(currentLesson, answers, completedVideoIds).videoUnlocked;

  const ThemeIcon = theme === 'dark' ? Sun : theme === 'sepia' ? BookOpen : Moon;
  const themeLabel = theme === 'light' ? 'Sáng' : theme === 'sepia' ? 'Giấy cũ' : 'Tối';

  return (
    <header
      className="sticky top-0 z-30 h-12 border-b backdrop-blur-md transition-colors"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 92%, transparent)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="h-full max-w-[1440px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={() => navigate('/roadmap')}
          className="font-serif-bible text-sm font-semibold tracking-[0.06em] uppercase whitespace-nowrap cursor-pointer hover:opacity-80 transition-opacity"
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

        {/* Right compact controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {rightSlot}

          {isStaff && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              title="Quản lý lộ trình & video (Admin/Mod)"
              aria-label="Mở trang quản trị"
              className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:opacity-80"
              style={{
                color: location.pathname === '/admin' ? 'var(--accent)' : 'var(--text-muted)',
              }}
            >
              <SlidersHorizontal size={14} strokeWidth={1.8} />
            </button>
          )}

          <button
            type="button"
            onClick={cycleTheme}
            title={`Chế độ màu: ${themeLabel} (bấm để đổi)`}
            aria-label={`Đổi giao diện, hiện tại: ${themeLabel}`}
            className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:opacity-80"
            style={{ color: 'var(--text-muted)' }}
          >
            <ThemeIcon size={15} strokeWidth={1.7} />
          </button>

          <button
            type="button"
            onClick={() => navigate('/profile')}
            title={`${profile.characterName} — Hồ sơ cá nhân`}
            aria-label="Mở hồ sơ nhân vật"
            className="w-7 h-7 rounded-full overflow-hidden flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
            style={{
              backgroundColor: 'var(--bg-panel)',
              border: isProfile
                ? '2px solid var(--accent)'
                : '1.5px solid var(--border-subtle)',
            }}
          >
            <PilgrimAvatar outfit={profile.outfit} size={26} compact showShadow={false} />
          </button>
        </div>
      </div>
    </header>
  );
}
