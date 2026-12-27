import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Bookmark, Check, Pencil } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { OUTFIT_PALETTES, PilgrimAvatar } from '../components/PilgrimAvatar';
import { useAppStore } from '../store/useAppStore';
import { useTeamStore } from '../store/useTeamStore';
import { ROADMAP_LESSONS } from '../data/seedData';
import {
  CURRICULUM_LESSONS,
  CURRICULUM_TOTAL_LESSONS,
  type LessonTemplate,
} from '../data/curriculumTemplate';
import { countCompletedLessons, getCurriculumLessonProgress } from '../lib/progress';

const QUIPS = [
  'Hôm nay đọc tiếp bài đang học nhé! 😆',
  'Chưa đọc mà đòi ngủ hả?',
  'Đèn lồng sáng lắm rồi nè ✨',
  'Học 1 chút vui cả ngày!',
  'Áo mới đẹp quá ta ơi!',
];

interface CalendarDay {
  iso: string;
  display: string;
  month: number;
  lesson: LessonTemplate | null;
  status: 'rest' | 'upcoming' | 'ready' | 'done';
}

function buildCurriculumWeeks(
  answers: ReturnType<typeof useAppStore.getState>['answers'],
  completedVideoIds: string[],
): { weeks: CalendarDay[][]; monthLabels: { col: number; label: string }[] } {
  const byDate = new Map<string, LessonTemplate>();
  for (const lesson of CURRICULUM_LESSONS) {
    byDate.set(lesson.unlockDate, lesson);
  }

  // Span Monday 2027-01-04 through Sunday 2027-07-25 (29 weeks)
  const start = new Date(2027, 0, 4);
  const end = new Date(2027, 6, 25);
  const weeks: CalendarDay[][] = [];
  const monthLabels: { col: number; label: string }[] = [];
  let lastMonth = -1;

  const cursor = new Date(start);
  let col = 0;
  while (cursor <= end) {
    const week: CalendarDay[] = [];
    const firstMonth = cursor.getMonth() + 1;
    if (firstMonth !== lastMonth) {
      monthLabels.push({ col, label: `T${firstMonth}` });
      lastMonth = firstMonth;
    }

    for (let d = 0; d < 7; d++) {
      const y = cursor.getFullYear();
      const m = cursor.getMonth() + 1;
      const day = cursor.getDate();
      const iso = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const display = `${String(day).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
      const lesson = byDate.get(iso) ?? null;

      let status: CalendarDay['status'] = 'rest';
      if (lesson) {
        const prog = getCurriculumLessonProgress(lesson, answers, completedVideoIds);
        if (prog.completed) {
          status = 'done';
        } else if (lesson.status === 'ready') {
          status = 'ready';
        } else {
          status = 'upcoming';
        }
      }

      week.push({ iso, display, month: m, lesson, status });
      cursor.setDate(cursor.getDate() + 1);
    }

    weeks.push(week);
    col += 1;
  }

  return { weeks, monthLabels };
}

export function ProfilePage() {
  const navigate = useNavigate();
  const {
    profile,
    activeLessonId,
    answers,
    completedVideoIds,
    rewindAnchor,
    updateProfile,
    cycleOutfit,
  } = useAppStore();
  const { members, currentMemberId, signInAs } = useTeamStore();
  const currentUser = members.find((m) => m.id === currentMemberId) ?? members[0];
  const completedCount = countCompletedLessons(answers, completedVideoIds);

  const [characterName, setCharacterName] = useState(profile.characterName);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio);
  const [email, setEmail] = useState(profile.email);

  useEffect(() => {
    setCharacterName(profile.characterName);
    setDisplayName(profile.displayName);
    setBio(profile.bio);
    setEmail(profile.email);
  }, [profile.characterName, profile.displayName, profile.bio, profile.email]);
  const [saved, setSaved] = useState(false);
  const [jumping, setJumping] = useState(false);
  const [quipIdx, setQuipIdx] = useState(0);
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const activeLesson =
    ROADMAP_LESSONS.find((l) => l.id === activeLessonId) ?? ROADMAP_LESSONS[0];
  const outfitInfo = OUTFIT_PALETTES[profile.outfit];

  const { weeks, monthLabels } = useMemo(
    () => buildCurriculumWeeks(answers, completedVideoIds),
    [answers, completedVideoIds],
  );

  const triggerPoke = () => {
    setQuipIdx((i) => (i + 1) % QUIPS.length);
    setJumping(false);
    requestAnimationFrame(() => {
      setJumping(true);
      window.setTimeout(() => setJumping(false), 560);
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      characterName: characterName.trim() || 'Bé Lữ Khách',
      displayName: displayName.trim() || 'Người học',
      bio: bio.trim(),
      email: email.trim(),
    });
    setSaved(true);
    triggerPoke();
    window.setTimeout(() => setSaved(false), 1800);
  };

  const getCellStyle = (status: CalendarDay['status']) => {
    if (status === 'done') return { backgroundColor: 'var(--heat-4)' };
    if (status === 'ready') return { backgroundColor: 'var(--accent)' };
    if (status === 'upcoming') return { backgroundColor: 'var(--heat-2)' };
    return { backgroundColor: 'var(--heat-0)' };
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <TopNav
        rightSlot={
          <div className="flex items-center gap-2">
            <select
              value={currentUser.id}
              onChange={(e) => signInAs(e.target.value)}
              aria-label="Đổi tài khoản mô phỏng Gmail"
              title="Đổi tài khoản mô phỏng Gmail (Admin / Mod)"
              className="text-[11px] font-medium px-2.5 py-1 rounded-full border outline-none cursor-pointer"
              style={{
                backgroundColor:
                  currentUser.role === 'admin' ? 'var(--accent-soft)' : 'var(--bg-panel)',
                borderColor:
                  currentUser.role === 'admin' ? 'var(--accent)' : 'var(--border-subtle)',
                color: currentUser.role === 'admin' ? 'var(--accent)' : 'var(--text-primary)',
              }}
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.role === 'admin' ? 'Admin' : 'Mod'})
                </option>
              ))}
            </select>
            <span
              className="font-mono-ref text-[11px] px-2 py-0.5 rounded-full whitespace-nowrap hidden sm:inline-flex"
              style={{ color: 'var(--sage)', backgroundColor: 'var(--sage-soft)' }}
            >
              {completedCount} / {CURRICULUM_TOTAL_LESSONS} bài
            </span>
          </div>
        }
      />

      <main className="flex-1 w-full max-w-[1040px] mx-auto px-4 sm:px-6 py-7 sm:py-14 pb-24 md:pb-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-7 items-start">
          {/* LEFT: Playful Character Stage + Saved Câu Neo */}
          <section className="md:col-span-5 flex flex-col items-center space-y-6">
            <div
              className="relative w-full max-w-[340px] rounded-3xl border p-7 flex flex-col items-center"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div
                className="relative px-4 py-2 rounded-2xl border text-[13px] font-medium text-center mb-4 max-w-[240px]"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                  boxShadow: 'var(--shadow-card)',
                }}
              >
                {QUIPS[quipIdx]}
              </div>

              <div
                onClick={triggerPoke}
                className="cursor-pointer select-none"
                title="Chạm nhẹ vào mình đi!"
              >
                <PilgrimAvatar outfit={profile.outfit} size={172} jumping={jumping} />
              </div>

              <button
                type="button"
                onClick={() => {
                  cycleOutfit();
                  triggerPoke();
                }}
                title={`Đổi màu áo (hiện tại: ${outfitInfo.name})`}
                aria-label="Đổi màu áo nhân vật"
                className="tactile-pill absolute bottom-4 right-4 w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
                style={{ color: 'var(--accent)' }}
              >
                <Pencil size={16} strokeWidth={2} />
              </button>
            </div>

            <div className="text-center space-y-1.5">
              <h1
                className="font-serif-bible text-2xl font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                {characterName.trim() || profile.characterName}
              </h1>
              <p
                className="inline-flex items-center gap-1.5 font-mono-ref text-[11px] px-3 py-1 rounded-full"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                Đang học {activeLesson.title}
              </p>
            </div>

            {/* Saved Anchor Verses (Câu Neo từ các chặng Nhìn lại) */}
            <div
              className="w-full max-w-[340px] rounded-3xl border p-5 space-y-3"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <Bookmark size={14} style={{ color: 'var(--accent)' }} />
                  Câu Neo đã lưu
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/rewind')}
                  className="text-[11.5px] font-medium cursor-pointer hover:opacity-75"
                  style={{ color: 'var(--accent)' }}
                >
                  {rewindAnchor ? 'Xem lại →' : 'Mở Nhìn lại →'}
                </button>
              </div>

              {rewindAnchor ? (
                <div
                  className="rounded-2xl border-l-[3px] px-4 py-3 space-y-1.5"
                  style={{
                    backgroundColor: 'var(--bg-quote)',
                    borderColor: 'var(--accent)',
                  }}
                >
                  <p
                    className="font-mono-ref text-[10.5px] font-medium"
                    style={{ color: 'var(--accent)' }}
                  >
                    Chặng 1 · {rewindAnchor.refLabel}
                  </p>
                  <p
                    className="font-serif-bible italic text-[13.5px] leading-relaxed"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    “{rewindAnchor.text}”
                  </p>
                </div>
              ) : (
                <p className="text-[12.5px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Chưa chọn Câu Neo. Mở <strong>Nhìn lại</strong> sau 3 bài học.
                </p>
              )}
            </div>
          </section>

          {/* RIGHT: Personal Info + Real 2027 Curriculum Heatmap */}
          <section className="md:col-span-7">
            <form
              onSubmit={handleSave}
              className="rounded-3xl border p-6 sm:p-8 space-y-5"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <header>
                <h2
                  className="font-serif-bible text-2xl font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Thông tin cá nhân
                </h2>
                <p className="text-[13px] mt-1" style={{ color: 'var(--text-muted)' }}>
                  Tùy chỉnh tên nhân vật và theo dõi lịch học 78 bài năm 2027
                </p>
              </header>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                    Tên nhân vật
                  </span>
                  <input
                    type="text"
                    value={characterName}
                    onChange={(e) => setCharacterName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border outline-none transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                    Tên hiển thị
                  </span>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border outline-none transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Giới thiệu ngắn
                </span>
                <input
                  type="text"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border outline-none transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </label>

              {/* Real 2027 Curriculum Calendar Heatmap (78 unlock dates) */}
              <div className="pt-2 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs font-semibold shrink-0" style={{ color: 'var(--text-primary)' }}>
                    Lịch học 2027
                  </div>
                  <div
                    className="flex items-center gap-2.5 text-[10.5px] shrink-0"
                    style={{ color: 'var(--text-subtle)' }}
                  >
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="w-2.5 h-2.5 rounded-[2px] inline-block"
                        style={{ backgroundColor: 'var(--heat-2)' }}
                      />
                      Lịch
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="w-2.5 h-2.5 rounded-[2px] inline-block"
                        style={{ backgroundColor: 'var(--accent)' }}
                      />
                      Mở
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="w-2.5 h-2.5 rounded-[2px] inline-block"
                        style={{ backgroundColor: 'var(--heat-4)' }}
                      />
                      Xong
                    </span>
                  </div>
                </div>

                {/* Fixed-height single-line status readout prevents layout jump on hover/tap */}
                <div
                  className="h-4 leading-4 text-[11px] truncate"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {hoveredDay ?? `${completedCount}/${CURRICULUM_TOTAL_LESSONS} bài xong`}
                </div>

                <div
                  className="p-3 rounded-2xl border overflow-x-auto"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="min-w-max space-y-1">
                    {/* Month labels aligned by week column */}
                    <div className="flex gap-1 text-[9.5px] font-mono-ref" style={{ color: 'var(--text-subtle)' }}>
                      {weeks.map((_, wi) => {
                        const hit = monthLabels.find((m) => m.col === wi);
                        return (
                          <div key={wi} className="w-3 text-left overflow-visible whitespace-nowrap">
                            {hit ? hit.label : ''}
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex gap-1">
                      {weeks.map((week, wi) => (
                        <div key={wi} className="flex flex-col gap-1">
                          {week.map((day) => {
                            const shortDate = day.display.slice(0, 5);
                            const tooltip = day.lesson
                              ? `${shortDate} · ${day.lesson.topic} · ${
                                  day.status === 'done'
                                    ? 'Xong'
                                    : day.status === 'ready'
                                      ? 'Mở'
                                      : 'Sắp mở'
                                }`
                              : `${shortDate} · Nghỉ`;

                            return (
                              <button
                                key={day.iso}
                                type="button"
                                onMouseEnter={() => setHoveredDay(tooltip)}
                                onMouseLeave={() => setHoveredDay(null)}
                                onFocus={() => setHoveredDay(tooltip)}
                                onBlur={() => setHoveredDay(null)}
                                aria-label={tooltip}
                                title={tooltip}
                                className="w-3 h-3 rounded-[2.5px] transition-transform hover:scale-125 cursor-pointer"
                                style={getCellStyle(day.status)}
                              />
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Email
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border outline-none transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </label>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="submit"
                  className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-5 py-2.5 rounded-xl cursor-pointer"
                >
                  {saved ? (
                    <>
                      <Check size={15} strokeWidth={2.4} />
                      Đã lưu
                    </>
                  ) : (
                    'Lưu thay đổi'
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="inline-flex items-center gap-1 text-[13px] font-medium cursor-pointer hover:opacity-75 transition-opacity"
                  style={{ color: 'var(--accent)' }}
                >
                  Xem trên lộ trình
                  <ArrowRight size={14} strokeWidth={1.8} />
                </button>
              </div>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
