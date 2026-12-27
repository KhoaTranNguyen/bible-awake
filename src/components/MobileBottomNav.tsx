import { NavLink, useLocation } from 'react-router-dom';
import { BookOpen, Lock, Map, Play } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useAuth } from '../context/AuthContext';
import { ROADMAP_LESSONS } from '../data/seedData';
import { getLessonProgress } from '../lib/progress';
import { PilgrimAvatar } from './PilgrimAvatar';

const ITEMS = [
  { to: '/roadmap', label: 'Lộ trình', icon: Map, end: true },
  { to: '/study', label: 'Đọc', icon: BookOpen, end: false },
  { to: '/video', label: 'Video', icon: Play, end: false },
];

export function MobileBottomNav() {
  const location = useLocation();
  const { activeLessonId, answers, completedVideoIds, profile } = useAppStore();
  const { role, name, adminPreviewAsLearner } = useAuth();
  if (location.pathname === '/' || location.pathname === '/onboarding') return null;
  const viewer = {
    role: role === 'admin' && adminPreviewAsLearner ? ('learner' as const) : role,
    name,
  };
  const currentLesson =
    ROADMAP_LESSONS.find((l) => l.id === activeLessonId) ?? ROADMAP_LESSONS[0];
  const isVideoLocked = !getLessonProgress(currentLesson, answers, completedVideoIds, viewer).videoUnlocked;

  return (
    <nav
      aria-label="Điều hướng di động"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 96%, transparent)',
        borderColor: 'var(--border-subtle)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <div className="grid grid-cols-4 h-[60px]">
        {ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] transition-colors active:scale-95"
            style={({ isActive }) => ({
              color: isActive ? 'var(--accent)' : 'var(--text-muted)',
              fontWeight: isActive ? 600 : 500,
            })}
          >
            {({ isActive }) => (
              <>
                <span
                  className="relative w-12 h-7 rounded-full flex items-center justify-center transition-colors"
                  style={{
                    backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                  }}
                >
                  <Icon size={18} strokeWidth={isActive ? 2.25 : 1.75} />
                  {to === '/video' && isVideoLocked && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0.5 right-1.5 w-3.5 h-3.5 rounded-full flex items-center justify-center border"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-subtle)',
                      }}
                    >
                      <Lock size={8} strokeWidth={2.6} />
                    </span>
                  )}
                </span>
                <span className="leading-none">{label}</span>
              </>
            )}
          </NavLink>
        ))}

        {/* Merged Profile tab with user's mini PilgrimAvatar (replaces duplicate TopNav avatar on mobile) */}
        <NavLink
          to="/profile"
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] transition-colors active:scale-95"
          style={({ isActive }) => ({
            color: isActive ? 'var(--accent)' : 'var(--text-muted)',
            fontWeight: isActive ? 600 : 500,
          })}
        >
          {({ isActive }) => (
            <>
              <span
                className="w-12 h-7 rounded-full flex items-center justify-center transition-colors"
                style={{
                  backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                }}
              >
                <span
                  className="w-6 h-6 rounded-full overflow-hidden flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    border: isActive ? '2px solid var(--accent)' : '1.5px solid var(--border-subtle)',
                  }}
                >
                  <PilgrimAvatar outfit={profile.outfit} size={22} compact showShadow={false} />
                </span>
              </span>
              <span className="leading-none">Hồ sơ</span>
            </>
          )}
        </NavLink>
      </div>
    </nav>
  );
}
