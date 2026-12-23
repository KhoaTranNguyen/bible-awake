import { Moon, Sun, BookOpen } from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { PilgrimAvatar } from './PilgrimAvatar';

interface TopNavProps {
  rightSlot?: React.ReactNode;
  cinema?: boolean;
}

const NAV_ITEMS = [
  { to: '/', label: 'Lộ trình' },
  { to: '/study', label: 'Đọc' },
  { to: '/video', label: 'Video' },
];

export function TopNav({ rightSlot, cinema = false }: TopNavProps) {
  const { theme, cycleTheme, profile } = useAppStore();
  const navigate = useNavigate();
  const location = useLocation();
  const isProfile = location.pathname === '/profile';

  const ThemeIcon = theme === 'dark' ? Sun : theme === 'sepia' ? BookOpen : Moon;
  const themeLabel = theme === 'light' ? 'Sáng' : theme === 'sepia' ? 'Sepia' : 'Tối';

  return (
    <header
      className="sticky top-0 z-30 h-12 border-b backdrop-blur-md transition-colors"
      style={{
        backgroundColor: cinema ? 'rgba(18, 18, 16, 0.88)' : 'color-mix(in srgb, var(--bg-canvas) 90%, transparent)',
        borderColor: cinema ? '#2C2A25' : 'var(--border-subtle)',
      }}
    >
      <div className="h-full max-w-[1440px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={() => navigate('/')}
          className="font-serif-bible text-sm font-semibold tracking-[0.06em] uppercase whitespace-nowrap cursor-pointer hover:opacity-80 transition-opacity"
          style={{ color: cinema ? '#E8E3D9' : 'var(--text-primary)' }}
        >
          Lời Hằng Sống
        </button>

        {/* Center 3-page navigation */}
        <nav className="flex items-center gap-5 sm:gap-7 h-full" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className="relative h-full flex items-center text-[13px] font-medium whitespace-nowrap transition-colors"
              style={({ isActive }) => ({
                color: isActive
                  ? cinema
                    ? '#E8E3D9'
                    : 'var(--text-primary)'
                  : cinema
                    ? '#8A8479'
                    : 'var(--text-muted)',
              })}
            >
              {({ isActive }) => (
                <>
                  {item.label}
                  {isActive && (
                    <span
                      className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full"
                      style={{ backgroundColor: cinema ? '#C9A46B' : 'var(--accent)' }}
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

          <button
            type="button"
            onClick={cycleTheme}
            title={`Chế độ màu: ${themeLabel} (bấm để đổi)`}
            aria-label={`Đổi giao diện, hiện tại: ${themeLabel}`}
            className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:opacity-80"
            style={{ color: cinema ? '#9E978B' : 'var(--text-muted)' }}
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
              backgroundColor: cinema ? '#26231D' : 'var(--bg-panel)',
              border: isProfile
                ? `2px solid ${cinema ? '#C9A46B' : 'var(--accent)'}`
                : `1.5px solid ${cinema ? '#3A362E' : 'var(--border-subtle)'}`,
            }}
          >
            <PilgrimAvatar outfit={profile.outfit} size={26} compact showShadow={false} />
          </button>
        </div>
      </div>
    </header>
  );
}
