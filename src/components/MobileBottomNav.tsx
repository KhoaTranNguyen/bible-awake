import { NavLink, useLocation } from 'react-router-dom';
import { BookOpen, Lock, Map, Play, Sparkles } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useAuth } from '../context/AuthContext';
import { canBypassLessonLock, getCurriculumLessonProgress } from '../lib/progress';
import { getAllMergedLessons, useAdminStore } from '../store/useAdminStore';
import { PilgrimAvatar } from './PilgrimAvatar';

const ITEMS: Array<{
  to: string;
  label: string;
  lines?: [string, string];
  icon: typeof Map;
  end: boolean;
}> = [
  { to: '/roadmap', label: 'Lộ trình', icon: Map, end: true },
  { to: '/study', label: 'Quan sát', icon: BookOpen, end: false },
  {
    to: '/video',
    label: 'Suy ngẫm & Áp dụng',
    lines: ['Suy ngẫm', '& Áp dụng'],
    icon: Play,
    end: false,
  },
  { to: '/ending', label: 'Kết bài', icon: Sparkles, end: false },
];

export function MobileBottomNav() {
  const location = useLocation();
  const { activeLessonId, answers, videoAnswers, completedVideoIds, submittedVideoIds, profile } =
    useAppStore();
  const { role, name, adminPreviewAsLearner } = useAuth();
  const overrides = useAdminStore((s) => s.overrides);
  const customLessons = useAdminStore((s) => s.customLessons);
  const ownerGroupEmails = useAdminStore((s) => s.ownerGroupEmails);
  if (location.pathname === '/' || location.pathname === '/onboarding' || location.pathname === '/privacy') return null;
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

  return (
    <nav
      aria-label="Điều hướng di động"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 96%, transparent)',
        borderColor: 'var(--border-subtle)',
        paddingBottom: 'max(4px, env(safe-area-inset-bottom))',
      }}
    >
      <div className="grid grid-cols-[1fr_1fr_1.35fr_1fr_1fr] min-h-[64px]">
        {ITEMS.map(({ to, label, lines, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className="flex flex-col items-center justify-start pt-2 pb-1 gap-0.5 transition-colors active:scale-95 min-w-0"
            style={({ isActive }) => ({
              color: isActive ? 'var(--accent)' : 'var(--text-muted)',
              fontWeight: isActive ? 600 : 500,
            })}
          >
            {({ isActive }) => (
              <>
                <span
                  className="relative w-10 h-7 rounded-full flex items-center justify-center transition-colors shrink-0"
                  style={{
                    backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                  }}
                >
                  <Icon size={18} strokeWidth={isActive ? 2.25 : 1.75} />
                  {((to === '/study' && isStudyLocked) ||
                    (to === '/video' && isVideoLocked) ||
                    (to === '/ending' && isEndingLocked)) && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0.5 right-0.5 w-3.5 h-3.5 rounded-full flex items-center justify-center border"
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
                <span className="leading-[1.15] text-center text-[9.5px] px-0.5 whitespace-nowrap">
                  {lines ? (
                    <>
                      <span className="block">{lines[0]}</span>
                      <span className="block">{lines[1]}</span>
                    </>
                  ) : (
                    label
                  )}
                </span>
              </>
            )}
          </NavLink>
        ))}

        {/* Merged Profile tab with user's mini PilgrimAvatar (replaces duplicate TopNav avatar on mobile) */}
        <NavLink
          to="/profile"
          className="flex flex-col items-center justify-start pt-2 pb-1 gap-0.5 transition-colors active:scale-95 min-w-0"
          style={({ isActive }) => ({
            color: isActive ? 'var(--accent)' : 'var(--text-muted)',
            fontWeight: isActive ? 600 : 500,
          })}
        >
          {({ isActive }) => (
            <>
              <span
                className="w-10 h-7 rounded-full flex items-center justify-center transition-colors shrink-0"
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
              <span className="leading-[1.15] text-[9.5px] whitespace-nowrap">Hồ sơ</span>
            </>
          )}
        </NavLink>
      </div>
    </nav>
  );
}
