import { useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Clapperboard, Lightbulb, Link2, Lock, Sparkles } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { PilgrimAvatar } from '../components/PilgrimAvatar';
import { useAppStore } from '../store/useAppStore';
import {
  getAllMergedLessons,
  getEffectiveEndingCards,
  useAdminStore,
  type LessonDraftOverride,
} from '../store/useAdminStore';
import { awsApi, isAwsApiConfigured } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import {
  canBypassLessonLock,
  getCurriculumLessonProgress,
  isAssignedModLesson,
} from '../lib/progress';

export function EndingPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { activeLessonId, answers, videoAnswers, completedVideoIds, submittedVideoIds, profile } =
    useAppStore();

  const overrides = useAdminStore((s) => s.overrides);
  const customLessons = useAdminStore((s) => s.customLessons);
  const ownerGroupEmails = useAdminStore((s) => s.ownerGroupEmails);
  const hydrateOverrides = useAdminStore((s) => s.hydrateOverrides);
  const auth = useAuth();

  useEffect(() => {
    if (!isAwsApiConfigured) return;
    let cancelled = false;
    const req = auth.isStaff ? awsApi.listAdminLessons() : awsApi.listLessons();
    req
      .then((res) => {
        if (cancelled) return;
        const map: Record<string, LessonDraftOverride> = {};
        for (const raw of (res.lessons ?? []) as Array<Record<string, unknown>>) {
          const id = typeof raw.id === 'string' ? raw.id : null;
          if (!id) continue;
          const updatedAt =
            typeof raw.updatedAt === 'string'
              ? Date.parse(raw.updatedAt) || 0
              : typeof raw.updatedAt === 'number'
                ? raw.updatedAt
                : 0;
          map[id] = { ...(raw as LessonDraftOverride), updatedAt };
        }
        if (Object.keys(map).length > 0) hydrateOverrides(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [auth.isStaff, hydrateOverrides]);

  const mergedLessons = useMemo(
    () => getAllMergedLessons(overrides, customLessons, ownerGroupEmails),
    [overrides, customLessons, ownerGroupEmails],
  );

  const lessonParam = searchParams.get('lesson');
  const effectiveLessonId = lessonParam || activeLessonId || mergedLessons[0]?.id;
  const lesson = useMemo(
    () => mergedLessons.find((l) => l.id === effectiveLessonId) ?? mergedLessons[0],
    [mergedLessons, effectiveLessonId],
  );

  const endingCards = useMemo(
    () => getEffectiveEndingCards(lesson?.id, overrides),
    [lesson?.id, overrides],
  );

  const viewer = {
    role:
      (auth.role === 'admin' || auth.role === 'mod') && auth.adminPreviewAsLearner
        ? ('learner' as const)
        : auth.role,
    name: auth.name,
  };

  const lessonProg = lesson
    ? getCurriculumLessonProgress(
        lesson,
        answers,
        completedVideoIds,
        undefined,
        viewer,
        overrides,
        mergedLessons,
        videoAnswers,
      )
    : null;

  const isUnlocked = lesson
    ? canBypassLessonLock(lesson, viewer) ||
      (Boolean(lessonProg?.unlocked) &&
        (submittedVideoIds.includes(lesson.videoId) || Boolean(lessonProg?.videoDone)))
    : false;

  const canEditLesson =
    auth.role === 'admin' ||
    isAssignedModLesson(lesson, {
      role: auth.role,
      name: auth.name,
      email: auth.email,
      ownerGroupEmails,
    });

  const videoUrl = lesson ? `/video?lesson=${lesson.id}&id=${lesson.videoId}` : '/video';
  const editUrl = lesson ? `/admin?view=editor&lesson=${lesson.id}&tab=questions` : '/admin';

  return (
    <div
      className="min-h-dvh flex flex-col"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      <TopNav />

      {!lesson ? (
        <main className="flex-1 px-4 sm:px-6 py-12 pb-[calc(6rem+env(safe-area-inset-bottom))] flex items-center justify-center">
          <div
            className="w-full max-w-[460px] rounded-3xl border border-dashed p-8 text-center space-y-4"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            <p className="font-serif-bible text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              Không tìm thấy bài học
            </p>
            <button
              type="button"
              onClick={() => navigate('/roadmap')}
              className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-5 py-2.5 rounded-full cursor-pointer"
            >
              Về lộ trình
              <ArrowRight size={14} strokeWidth={2} />
            </button>
          </div>
        </main>
      ) : !isUnlocked ? (
        <main className="flex-1 px-4 sm:px-6 py-10 sm:py-16 pb-[calc(6rem+env(safe-area-inset-bottom))] flex flex-col items-center justify-center">
          <div
            className="w-full max-w-[460px] rounded-3xl border-[1.5px] p-7 sm:p-9 text-center space-y-5"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-popover)',
            }}
          >
            <div className="flex flex-col items-center gap-2">
              <div
                className="px-3.5 py-1.5 rounded-2xl border text-[12.5px] font-medium"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                Hoàn thành Suy ngẫm &amp; Áp dụng đã rồi mở Kết bài nha!
              </div>
              <PilgrimAvatar outfit={profile.outfit} size={118} />
            </div>

            <div className="space-y-1.5">
              <p
                className="inline-flex items-center gap-1.5 font-mono-ref text-[11px] uppercase tracking-[0.14em]"
                style={{ color: 'var(--accent)' }}
              >
                <Lock size={12} strokeWidth={2.2} />
                Kết bài đang tạm khóa
              </p>
              <h1
                className="font-serif-bible text-2xl font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                {lesson.topic}
              </h1>
              <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Hoàn thành phần Suy ngẫm &amp; Áp dụng của bài này để mở khóa Kết bài.
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate(videoUrl)}
              className="tactile-btn w-full inline-flex items-center justify-center gap-1.5 text-[13.5px] font-semibold px-5 py-2.5 rounded-full cursor-pointer"
            >
              Quay lại Suy ngẫm &amp; Áp dụng
              <ArrowRight size={15} strokeWidth={2} />
            </button>
          </div>
        </main>
      ) : endingCards.length === 0 ? (
        <main className="flex-1 px-4 sm:px-6 py-12 sm:py-16 pb-[calc(6rem+env(safe-area-inset-bottom))] flex flex-col items-center justify-center">
          <div
            className="w-full max-w-[460px] rounded-3xl border border-dashed p-8 text-center space-y-4"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="space-y-1.5">
              <p
                className="inline-flex items-center gap-1.5 font-mono-ref text-[10.5px] uppercase tracking-[0.14em]"
                style={{ color: 'var(--text-subtle)' }}
              >
                <Sparkles size={12} />
                Kết bài · Bài {lesson.index}
              </p>
              <h1
                className="font-serif-bible text-xl font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                Chưa có nội dung Kết bài
              </h1>
              <p className="text-[13px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Nội dung phần này hiện chưa được biên soạn.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {canEditLesson && (
                <button
                  type="button"
                  onClick={() => navigate(editUrl)}
                  className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-4 py-2 rounded-full cursor-pointer"
                >
                  Mở trình biên soạn
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('/roadmap')}
                className={
                  canEditLesson
                    ? 'tactile-pill inline-flex items-center gap-1.5 text-[13px] font-medium px-4 py-2 rounded-full cursor-pointer'
                    : 'tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-5 py-2.5 rounded-full cursor-pointer'
                }
                style={canEditLesson ? { color: 'var(--text-primary)' } : undefined}
              >
                Về lộ trình
                <ArrowRight size={14} strokeWidth={2} />
              </button>
            </div>
          </div>
        </main>
      ) : (
        <main className="flex-1 w-full max-w-[680px] mx-auto px-4 sm:px-6 py-8 sm:py-12 pb-[calc(6rem+env(safe-area-inset-bottom))] space-y-6">
          {/* Header Block */}
          <header className="space-y-2.5 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span
                className="inline-flex items-center gap-1.5 font-mono-ref text-[11px] font-semibold uppercase tracking-[0.14em]"
                style={{ color: 'var(--accent)' }}
              >
                <Sparkles size={13} strokeWidth={2.2} />
                Kết bài · Bài {lesson.index}
                {lesson.passageRef ? ` · ${lesson.passageRef}` : ''}
              </span>
            </div>

            <h1
              className="font-serif-bible text-2xl sm:text-3xl font-semibold tracking-tight leading-snug"
              style={{ color: 'var(--text-primary)' }}
            >
              {lesson.topic}
            </h1>
          </header>

          {/* After-Credit Cards */}
          <section className="space-y-4">
            {endingCards.map((card) => {
              const palette =
                card.kind === 'funfact'
                  ? {
                      label: 'Fun fact · Bối cảnh gốc',
                      icon: Lightbulb,
                      accent: '#D97706',
                      bg: 'color-mix(in srgb, #D97706 7%, var(--bg-card))',
                      border: 'color-mix(in srgb, #D97706 28%, var(--border-subtle))',
                      badgeBg: 'color-mix(in srgb, #D97706 14%, var(--bg-panel))',
                    }
                  : card.kind === 'crossref'
                    ? {
                        label: 'Liên kết Kinh Thánh',
                        icon: Link2,
                        accent: 'var(--sage)',
                        bg: 'color-mix(in srgb, var(--sage) 8%, var(--bg-card))',
                        border: 'color-mix(in srgb, var(--sage) 30%, var(--border-subtle))',
                        badgeBg: 'var(--sage-soft)',
                      }
                    : {
                        label: 'Good to know · After-Credit',
                        icon: Clapperboard,
                        accent: '#5B6FA3',
                        bg: 'color-mix(in srgb, #5B6FA3 8%, var(--bg-card))',
                        border: 'color-mix(in srgb, #5B6FA3 28%, var(--border-subtle))',
                        badgeBg: 'color-mix(in srgb, #5B6FA3 14%, var(--bg-panel))',
                      };
              const BadgeIcon = palette.icon;

              return (
                <article
                  key={card.id}
                  className="rounded-3xl border-[1.5px] p-5 sm:p-6 space-y-3"
                  style={{
                    backgroundColor: palette.bg,
                    borderColor: palette.border,
                    boxShadow: 'var(--shadow-card)',
                  }}
                >
                  <span
                    className="inline-flex items-center gap-1.5 font-mono-ref text-[10.5px] font-bold uppercase tracking-[0.08em] px-2.5 py-1 rounded-full"
                    style={{
                      backgroundColor: palette.badgeBg,
                      color: palette.accent,
                    }}
                  >
                    <BadgeIcon size={12} strokeWidth={2.2} />
                    {palette.label}
                  </span>

                  {card.title && (
                    <h2
                      className="font-serif-bible text-[19px] font-semibold leading-snug"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {card.title}
                    </h2>
                  )}

                  {card.body && (
                    <p
                      className="text-[14px] leading-relaxed whitespace-pre-line"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {card.body}
                    </p>
                  )}

                  {(card.verseRef || card.verseText) && (
                    <div
                      className="rounded-2xl border border-dashed px-4 py-3 text-[13.5px] font-serif-bible italic leading-relaxed"
                      style={{
                        backgroundColor: 'var(--bg-quote)',
                        borderColor: palette.border,
                        color: 'var(--text-muted)',
                      }}
                    >
                      {card.verseRef && (
                        <span
                          className="font-mono-ref not-italic text-[11px] font-semibold mr-2"
                          style={{ color: palette.accent }}
                        >
                          {card.verseRef}
                        </span>
                      )}
                      {card.verseText && `“${card.verseText}”`}
                    </div>
                  )}
                </article>
              );
            })}
          </section>

          {/* Footer Navigation */}
          <footer
            className="pt-5 border-t flex flex-wrap items-center justify-between gap-3"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => navigate(videoUrl)}
              className="tactile-pill inline-flex items-center gap-1.5 text-[13px] font-medium px-4 py-2 rounded-full cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              <ArrowLeft size={14} strokeWidth={2} />
              Xem lại Suy ngẫm &amp; Áp dụng
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              {canEditLesson && (
                <button
                  type="button"
                  onClick={() => navigate(editUrl)}
                  className="tactile-pill inline-flex items-center gap-1.5 text-[12.5px] font-medium px-3.5 py-2 rounded-full cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Chỉnh sửa Kết bài
                </button>
              )}

              <button
                type="button"
                onClick={() => navigate('/roadmap')}
                className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-5 py-2.5 rounded-full cursor-pointer whitespace-nowrap"
              >
                Về lộ trình
                <ArrowRight size={14} strokeWidth={2} />
              </button>
            </div>
          </footer>
        </main>
      )}
    </div>
  );
}
