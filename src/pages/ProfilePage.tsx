import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Bookmark, Check, LogOut, Pencil, X } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { useAuth } from '../context/AuthContext';
import { isAwsConfigured } from '../lib/awsAuth';
import { awsApi, isAwsApiConfigured } from '../lib/apiClient';
import { OUTFIT_PALETTES, PilgrimAvatar } from '../components/PilgrimAvatar';
import { useAppStore } from '../store/useAppStore';
import { ROADMAP_LESSONS } from '../data/seedData';
import {
  CURRICULUM_LESSONS,
  CURRICULUM_TOTAL_LESSONS,
  type LessonTemplate,
} from '../data/curriculumTemplate';
import type { YouthGroupId } from '../types';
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
  const auth = useAuth();
  const {
    profile,
    activeLessonId,
    answers,
    completedVideoIds,
    rewindAnchor,
    updateProfile,
    cycleOutfit,
  } = useAppStore();
  const completedCount = countCompletedLessons(answers, completedVideoIds);

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio);
  const [editingBio, setEditingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState(profile.bio);
  const [email, setEmail] = useState(profile.email);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setNameDraft(profile.displayName);
    setBio(profile.bio);
    setBioDraft(profile.bio);
    setEmail(profile.email);
  }, [profile.displayName, profile.bio, profile.email]);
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

  const commitName = () => {
    const nextDisplayName = nameDraft.trim() || 'Người học';
    setDisplayName(nextDisplayName);
    setEditingName(false);
    updateProfile({
      characterName: nextDisplayName,
      displayName: nextDisplayName,
      bio: bio.trim(),
      email: email.trim(),
    });
    if (isAwsConfigured && isAwsApiConfigured && auth.isStaff) {
      awsApi.updateMe({ name: nextDisplayName, outfit: profile.outfit }).catch(() => {});
    }
    setSaved(true);
    triggerPoke();
    window.setTimeout(() => setSaved(false), 1800);
  };

  const commitBio = () => {
    const nextBio = bioDraft.trim();
    setBio(nextBio);
    setEditingBio(false);
    updateProfile({
      characterName: displayName.trim() || 'Người học',
      displayName: displayName.trim() || 'Người học',
      bio: nextBio,
      email: email.trim(),
    });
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
          <span
            className="font-mono-ref text-[11px] px-2 py-0.5 rounded-full whitespace-nowrap hidden sm:inline-flex"
            style={{ color: 'var(--sage)', backgroundColor: 'var(--sage-soft)' }}
          >
            {completedCount} / {CURRICULUM_TOTAL_LESSONS} bài
          </span>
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

            <div className="flex flex-col items-center text-center gap-1.5">
              {editingName ? (
                <div className="flex items-center justify-center gap-1.5">
                  <input
                    type="text"
                    autoFocus
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitName();
                      if (e.key === 'Escape') {
                        setNameDraft(displayName);
                        setEditingName(false);
                      }
                    }}
                    className="w-44 px-3 py-1.5 text-center text-base font-semibold rounded-xl border outline-none"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--accent)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={commitName}
                    aria-label="Lưu tên hiển thị"
                    className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)', color: '#FAF9F6' }}
                  >
                    <Check size={14} strokeWidth={2.5} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft(displayName);
                      setEditingName(false);
                    }}
                    aria-label="Hủy sửa tên"
                    className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer border"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <div className="inline-flex items-center justify-center gap-1.5">
                  <h1
                    className="font-serif-bible text-2xl font-semibold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {displayName.trim() || profile.displayName || 'Người học'}
                  </h1>
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft(displayName || profile.displayName || '');
                      setEditingName(true);
                    }}
                    title="Đổi tên hiển thị"
                    aria-label="Đổi tên hiển thị"
                    className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer hover:opacity-80"
                    style={{ backgroundColor: 'var(--bg-panel)', color: 'var(--text-muted)' }}
                  >
                    <Pencil size={13} strokeWidth={2} />
                  </button>
                  {saved && (
                    <span
                      className="inline-flex items-center text-[11px] font-medium"
                      style={{ color: 'var(--sage)' }}
                    >
                      <Check size={13} strokeWidth={2.5} />
                    </span>
                  )}
                </div>
              )}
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

              {/* Personal Anchor Note (merged from former "Giới thiệu ngắn" input) */}
              <div
                className="rounded-2xl border px-3.5 py-2.5 space-y-1"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-mono-ref text-[10px] font-medium uppercase tracking-[0.12em]"
                    style={{ color: 'var(--text-subtle)' }}
                  >
                    Câu châm ngôn cá nhân
                  </span>
                  {!editingBio && (
                    <button
                      type="button"
                      onClick={() => {
                        setBioDraft(bio);
                        setEditingBio(true);
                      }}
                      aria-label="Sửa câu châm ngôn cá nhân"
                      className="text-[11px] cursor-pointer hover:opacity-75 inline-flex items-center gap-1"
                      style={{ color: 'var(--accent)' }}
                    >
                      <Pencil size={10} />
                      {bio ? 'Sửa' : 'Thêm'}
                    </button>
                  )}
                </div>
                {editingBio ? (
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <input
                      type="text"
                      autoFocus
                      value={bioDraft}
                      onChange={(e) => setBioDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitBio();
                        if (e.key === 'Escape') {
                          setBioDraft(bio);
                          setEditingBio(false);
                        }
                      }}
                      placeholder="Viết câu bạn muốn nhớ..."
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-[12.5px] rounded-lg border outline-none"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--accent)',
                        color: 'var(--text-primary)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={commitBio}
                      aria-label="Lưu câu châm ngôn"
                      className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer shrink-0"
                      style={{ backgroundColor: 'var(--accent)', color: '#FAF9F6' }}
                    >
                      <Check size={13} strokeWidth={2.5} />
                    </button>
                  </div>
                ) : (
                  <p
                    className="font-serif-bible italic text-[13px] leading-relaxed"
                    style={{ color: bio ? 'var(--text-primary)' : 'var(--text-subtle)' }}
                  >
                    {bio ? `“${bio}”` : 'Chưa thêm câu cá nhân.'}
                  </p>
                )}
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

          {/* RIGHT: Real 2027 Curriculum Heatmap + Account Actions */}
          <section className="md:col-span-7">
            <div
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
                  Tiến độ &amp; Tài khoản
                </h2>
                <p className="text-[13px] mt-1" style={{ color: 'var(--text-muted)' }}>
                  Theo dõi lịch học 78 bài năm 2027 và thông tin cá nhân
                </p>
              </header>

              {/* Personal info fields (collected on first sign-in /onboarding, editable here) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                    Họ
                  </span>
                  <input
                    type="text"
                    value={profile.lastName ?? ''}
                    onChange={(e) => updateProfile({ lastName: e.target.value })}
                    placeholder="Nguyễn"
                    className="w-full px-3 py-2 text-sm rounded-xl border outline-none"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                    Tên
                  </span>
                  <input
                    type="text"
                    value={profile.firstName ?? ''}
                    onChange={(e) => updateProfile({ firstName: e.target.value })}
                    placeholder="Khoa"
                    className="w-full px-3 py-2 text-sm rounded-xl border outline-none"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                    Ngày sinh
                  </span>
                  <input
                    type="date"
                    value={profile.birthday ?? ''}
                    onChange={(e) => updateProfile({ birthday: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl border outline-none"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                    Nhóm
                  </span>
                  <select
                    value={profile.youthGroup ?? ''}
                    onChange={(e) =>
                      updateProfile({ youthGroup: e.target.value as YouthGroupId })
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl border outline-none cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <option value="">Chọn nhóm...</option>
                    {(['A', 'B', 'C', 'D'] as const).map((g) => (
                      <option key={g} value={g}>
                        Nhóm {g}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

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

              {/* Read-only Google Account Card */}
              <div
                className="rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                      Tài khoản Google
                    </span>
                    <span
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                      style={{
                        backgroundColor:
                          auth.role === 'admin' ? 'var(--accent-soft)' : 'var(--bg-card)',
                        color: auth.role === 'admin' ? 'var(--accent)' : 'var(--text-muted)',
                      }}
                    >
                      {auth.role === 'admin'
                        ? 'Admin'
                        : auth.role === 'mod'
                          ? 'Mod'
                          : 'Học viên'}
                    </span>
                  </div>
                  <p
                    className="font-mono-ref text-[12.5px] truncate"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {auth.email || email || 'Chưa liên kết email'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    auth.signOut();
                    navigate('/');
                  }}
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-full border cursor-pointer hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-muted)',
                  }}
                >
                  <LogOut size={12} />
                  Đăng xuất
                </button>
              </div>

              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => navigate('/roadmap')}
                  className="inline-flex items-center gap-1 text-[13px] font-medium cursor-pointer hover:opacity-75 transition-opacity"
                  style={{ color: 'var(--accent)' }}
                >
                  Xem trên lộ trình
                  <ArrowRight size={14} strokeWidth={1.8} />
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
