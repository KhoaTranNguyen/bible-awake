import { NavLink, useLocation } from 'react-router-dom';
import { BookOpen, Lock, Map, Play, User } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { ROADMAP_LESSONS } from '../data/seedData';
import { getLessonProgress } from '../lib/progress';

const ITEMS = [
  { to: '/roadmap', label: 'Lộ trình', icon: Map, end: true },
  { to: '/study', label: 'Đọc', icon: BookOpen, end: false },
  { to: '/video', label: 'Video', icon: Play, end: false },
  { to: '/profile', label: 'Hồ sơ', icon: User, end: false },
];

export function MobileBottomNav() {
  const location = useLocation();
  const { activeLessonId, answers, completedVideoIds } = useAppStore();
  if (location.pathname === '/') return null;
  const currentLesson =
    ROADMAP_LESSONS.find((l) => l.id === activeLessonId) ?? ROADMAP_LESSONS[0];
  const isVideoLocked = !getLessonProgress(currentLesson, answers, completedVideoIds).videoUnlocked;

  return (
    <nav
      aria-label="Điều hướng di động"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 94%, transparent)',
        borderColor: 'var(--border-subtle)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <div className="grid grid-cols-4 h-14">
        {ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors"
            style={({ isActive }) => ({
              color: isActive ? 'var(--accent)' : 'var(--text-muted)',
            })}
          >
            {({ isActive }) => (
              <>
                <span
                  className="w-8 h-6 rounded-full flex items-center justify-center transition-colors"
                  style={{
                    backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                  }}
                >
                  <Icon size={17} strokeWidth={isActive ? 2.2 : 1.75} />
                  {to === '/video' && isVideoLocked && (
                    <Lock
                      size={9}
                      strokeWidth={2.5}
                      className="ml-0.5"
                      style={{ color: 'var(--text-subtle)' }}
                    />
                  )}
                </span>
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
