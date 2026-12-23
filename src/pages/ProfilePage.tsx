import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Pencil } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { OUTFIT_PALETTES, PilgrimAvatar } from '../components/PilgrimAvatar';
import { useAppStore } from '../store/useAppStore';
import { ROADMAP_LESSONS } from '../data/seedData';
import { countCompletedLessons } from '../lib/progress';

const QUIPS = [
  'Hôm nay đọc Giăng 3 nhé! 😆',
  'Chưa đọc mà đòi ngủ hả?',
  'Đèn lồng sáng lắm rồi nè ✨',
  'Học 1 chút vui cả ngày!',
  'Áo mới đẹp quá ta ơi!',
];

export function ProfilePage() {
  const navigate = useNavigate();
  const { profile, activity, activeLessonId, answers, completedVideoIds, updateProfile, cycleOutfit } =
    useAppStore();
  const completedCount = countCompletedLessons(answers, completedVideoIds);

  const [characterName, setCharacterName] = useState(profile.characterName);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio);
  const [email, setEmail] = useState(profile.email);
  const [saved, setSaved] = useState(false);
  const [jumping, setJumping] = useState(false);
  const [quipIdx, setQuipIdx] = useState(0);
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const activeLesson =
    ROADMAP_LESSONS.find((l) => l.id === activeLessonId) ?? ROADMAP_LESSONS[2];
  const outfitInfo = OUTFIT_PALETTES[profile.outfit];

  // Group activity into 16 columns (weeks) x 7 days
  const weeks = useMemo(() => {
    const cols: Array<typeof activity> = [];
    for (let i = 0; i < activity.length; i += 7) {
      cols.push(activity.slice(i, i + 7));
    }
    return cols;
  }, [activity]);

  const activeDaysCount = useMemo(
    () => activity.filter((d) => d.level > 0).length,
    [activity],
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

  const heatColors = ['var(--heat-0)', 'var(--heat-1)', 'var(--heat-2)', 'var(--heat-3)', 'var(--heat-4)'];

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <TopNav
        rightSlot={
          <span
            className="font-mono-ref text-[11px] px-2 py-0.5 rounded-full whitespace-nowrap hidden sm:inline-flex"
            style={{ color: 'var(--sage)', backgroundColor: 'var(--sage-soft)' }}
          >
            {completedCount} bài đã học
          </span>
        }
      />

      <main className="flex-1 w-full max-w-[1040px] mx-auto px-4 sm:px-6 py-7 sm:py-14 pb-24 md:pb-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-7 items-start">
          {/* LEFT: Playful Character Stage with single pencil button */}
          <section className="md:col-span-5 flex flex-col items-center">
            <div
              className="relative w-full max-w-[340px] rounded-3xl border p-7 flex flex-col items-center"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              {/* Speech Bubble */}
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

              {/* Interactive SVG Pilgrim */}
              <div
                onClick={triggerPoke}
                className="cursor-pointer select-none"
                title="Bấm vào nhân vật để xem phản ứng!"
              >
                <PilgrimAvatar outfit={profile.outfit} size={172} jumping={jumping} />
              </div>

              {/* Single secondary circular pencil edit button */}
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

            <div className="mt-5 text-center space-y-1.5">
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
                Đang tại {activeLesson.title} · Áo {outfitInfo.name.toLowerCase()}
              </p>
            </div>
          </section>

          {/* RIGHT: Personal Info + GitHub-style Heatmap */}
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
                  Tùy chỉnh tên nhân vật và theo dõi nhịp đọc Kinh Thánh mỗi ngày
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

              {/* GitHub-style Contribution Heatmap */}
              <div className="pt-2 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                      Lịch đọc Kinh Thánh
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {hoveredDay ?? `${activeDaysCount} ngày đọc trong 16 tuần qua`}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                    <span>Ít</span>
                    {heatColors.map((c, i) => (
                      <span
                        key={i}
                        className="w-2.5 h-2.5 rounded-[2px] inline-block"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                    <span>Nhiều</span>
                  </div>
                </div>

                <div
                  className="p-3 rounded-2xl border overflow-x-auto"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex gap-1.5 min-w-max">
                    {weeks.map((week, wi) => (
                      <div key={wi} className="flex flex-col gap-1.5">
                        {week.map((day) => (
                          <button
                            key={day.date}
                            type="button"
                            onMouseEnter={() =>
                              setHoveredDay(
                                `${day.date} · ${day.minutes === 0 ? 'Ngày nghỉ' : `${day.minutes} phút đọc`}`,
                              )
                            }
                            onMouseLeave={() => setHoveredDay(null)}
                            aria-label={`${day.date}: ${day.minutes} phút đọc`}
                            className="w-3.5 h-3.5 rounded-[3px] transition-transform hover:scale-125 cursor-pointer"
                            style={{ backgroundColor: heatColors[day.level] }}
                          />
                        ))}
                      </div>
                    ))}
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
