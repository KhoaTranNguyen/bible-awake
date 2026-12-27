import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Download,
  Film,
  HelpCircle,
  LayoutList,
  Link2,
  Loader2,
  PanelLeft,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  User,
} from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { CurriculumStageList } from '../components/CurriculumStageList';
import {
  CURRICULUM_TOTAL_STAGES,
  REWIND_CHECKPOINTS,
  type CurriculumOwner,
  type LessonContentStatus,
} from '../data/curriculumTemplate';
import {
  getAllMergedLessons,
  useAdminStore,
  type EditableQuestionDraft,
  type MergedAdminLesson,
} from '../store/useAdminStore';
import type { QuestionKind } from '../types';

type EditorTab = 'info' | 'video' | 'questions';
type AdminViewMode = 'editor' | 'stages';
type OwnerFilter = 'all' | CurriculumOwner;
type StatusFilter = 'all' | LessonContentStatus;

const OWNERS: CurriculumOwner[] = ['Quân', 'Khoa', 'Giao'];
const QUESTION_KINDS: { value: QuestionKind; label: string }[] = [
  { value: 'choice', label: 'Trắc nghiệm (1)' },
  { value: 'multi', label: 'Chọn nhiều' },
  { value: 'cloze', label: 'Điền từ khóa' },
  { value: 'reflection', label: 'Tự luận / Suy ngẫm' },
];

function formatDuration(sec?: number): string {
  if (!sec || sec <= 0) return '—';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function AdminPage() {
  const { overrides, updateLesson, resetLesson } = useAdminStore();
  const lessons = useMemo(() => getAllMergedLessons(overrides), [overrides]);

  const [viewMode, setViewMode] = useState<AdminViewMode>('editor');
  const [selectedId, setSelectedId] = useState<string>(lessons[0]?.id ?? '');
  const [tab, setTab] = useState<EditorTab>('info');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<number>(0); // 0 = all
  const [ownerFilter, setOwnerFilter] = useState<OwnerFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const [videoUrlDraft, setVideoUrlDraft] = useState('');
  const [resolving, setResolving] = useState(false);
  const [resolveErr, setResolveErr] = useState<string | null>(null);
  const [resolveMsg, setResolveMsg] = useState<string | null>(null);

  const selectedLesson = useMemo(
    () => lessons.find((l) => l.id === selectedId) ?? lessons[0],
    [lessons, selectedId],
  );

  const stats = useMemo(() => {
    const ready = lessons.filter((l) => l.status === 'ready').length;
    const withVideo = lessons.filter((l) => Boolean(l.youtubeId)).length;
    const edited = lessons.filter((l) => l.hasOverride).length;
    return { total: lessons.length, ready, withVideo, edited };
  }, [lessons]);

  const filteredStages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return REWIND_CHECKPOINTS.filter((cp) => stageFilter === 0 || cp.stage === stageFilter)
      .map((cp) => {
        const stageLessons = lessons.filter((l) => {
          if (l.stage !== cp.stage) return false;
          if (ownerFilter !== 'all' && l.owner !== ownerFilter) return false;
          if (statusFilter !== 'all' && l.status !== statusFilter) return false;
          if (q) {
            const hay =
              `${l.index} ${l.topic} ${l.book} ${l.principleCode} ${l.owner} ${l.passageRef ?? ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });
        return { checkpoint: cp, stageLessons };
      })
      .filter((s) => s.stageLessons.length > 0);
  }, [lessons, search, stageFilter, ownerFilter, statusFilter]);

  const handleSelectLesson = (lesson: MergedAdminLesson) => {
    setSelectedId(lesson.id);
    setVideoUrlDraft(lesson.youtubeUrl ?? '');
    setResolveErr(null);
    setResolveMsg(null);
  };

  const handleResolveVideo = async () => {
    const target = (videoUrlDraft || selectedLesson.youtubeUrl || '').trim();
    if (!target) return;
    setResolving(true);
    setResolveErr(null);
    setResolveMsg(null);

    try {
      const res = await fetch('/api/videos/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ youtubeUrl: target, downloadSubtitles: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

      updateLesson(selectedLesson.id, {
        youtubeId: data.youtubeId,
        youtubeUrl: data.youtubeUrl,
        vttPath: data.vttUrl,
        subtitleSource: data.subtitleSource,
        videoTitle: data.title,
        videoDurationSec: data.durationSec,
      });
      setVideoUrlDraft(data.youtubeUrl);
      setResolveMsg(
        `Đã lấy metadata (${formatDuration(data.durationSec)}) · phụ đề: ${
          data.subtitleSource === 'manual'
            ? 'tay (vi)'
            : data.subtitleSource === 'auto'
              ? 'tự động (vi)'
              : 'chưa có'
        }`,
      );
    } catch (err) {
      setResolveErr(
        err instanceof Error
          ? err.message
          : 'Không gọi được /api/videos/resolve. Hãy chạy lại `npm run dev`.',
      );
    } finally {
      setResolving(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(lessons, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `curriculum-78-lessons-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const updateQuestionList = (
    bucket: 'studyQuestions' | 'videoQuestions',
    qIdx: number,
    patch: Partial<EditableQuestionDraft>,
  ) => {
    const list = [...selectedLesson[bucket]];
    const current = list[qIdx];
    const next: EditableQuestionDraft = { ...current, ...patch };
    if (
      (next.kind === 'choice' || next.kind === 'multi') &&
      next.options.length === 0
    ) {
      next.options = [
        { id: 'a', label: '', isCorrect: true },
        { id: 'b', label: '', isCorrect: false },
      ];
    }
    list[qIdx] = next;
    updateLesson(selectedLesson.id, { [bucket]: list });
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <TopNav
        rightSlot={
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-85 whitespace-nowrap"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Download size={12} />
            Xuất JSON
          </button>
        }
      />

      <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 py-6 pb-20">
        {/* Header & KPI Row */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
          <div className="space-y-2.5">
            <div>
              <p
                className="font-mono-ref text-[10.5px] tracking-[0.18em] uppercase"
                style={{ color: 'var(--text-subtle)' }}
              >
                Không gian biên soạn · Lời Hằng Sống
              </p>
              <h1
                className="font-serif-bible text-2xl sm:text-3xl font-semibold mt-0.5"
                style={{ color: 'var(--text-primary)' }}
              >
                Quản Lý 78 Bài Học &amp; 26 Chặng
              </h1>
            </div>

            {/* 2-mode layout switcher for easy comparison */}
            <div
              className="inline-flex items-center p-1 rounded-full border gap-1"
              style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
              role="tablist"
              aria-label="Chế độ hiển thị trang quản trị"
            >
              {[
                { id: 'editor' as const, label: 'Trình soạn 2 cột', icon: PanelLeft },
                { id: 'stages' as const, label: 'Danh sách chặng', icon: LayoutList },
              ].map((m) => {
                const Icon = m.icon;
                const active = viewMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setViewMode(m.id)}
                    className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-full cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--bg-card)' : 'transparent',
                      color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                      boxShadow: active ? 'var(--shadow-card)' : 'none',
                    }}
                  >
                    <Icon size={13} />
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 sm:gap-2.5 text-center">
            {[
              { label: 'Tổng bài', value: stats.total },
              { label: 'Sẵn sàng', value: stats.ready, accent: 'var(--sage)' },
              { label: 'Có Video', value: `${stats.withVideo}/78`, accent: 'var(--accent)' },
              { label: 'Đã chỉnh', value: stats.edited },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="px-3 py-2 rounded-xl border min-w-[72px]"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
              >
                <div
                  className="font-mono-ref text-sm sm:text-base font-semibold leading-tight"
                  style={{ color: kpi.accent ?? 'var(--text-primary)' }}
                >
                  {kpi.value}
                </div>
                <div className="text-[10px] mt-0.5" style={{ color: 'var(--text-subtle)' }}>
                  {kpi.label}
                </div>
              </div>
            ))}
          </div>
        </header>

        {viewMode === 'stages' ? (
          <CurriculumStageList />
        ) : (
        <>
        {/* Filter Bar */}
        <div
          className="rounded-2xl border p-3 mb-5 flex flex-wrap items-center gap-2.5"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="relative flex-1 min-w-[180px]">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text-subtle)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm chủ đề, sách, NT#..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border text-[12.5px] outline-none"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(Number(e.target.value))}
            aria-label="Lọc theo chặng"
            className="px-2.5 py-1.5 rounded-lg border text-[12px] outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <option value={0}>Tất cả chặng ({CURRICULUM_TOTAL_STAGES})</option>
            {REWIND_CHECKPOINTS.map((cp) => (
              <option key={cp.stage} value={cp.stage}>
                Chặng {cp.stage}
              </option>
            ))}
          </select>

          <select
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value as OwnerFilter)}
            aria-label="Lọc theo người phụ trách"
            className="px-2.5 py-1.5 rounded-lg border text-[12px] outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <option value="all">Mọi người soạn</option>
            {OWNERS.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            aria-label="Lọc theo trạng thái"
            className="px-2.5 py-1.5 rounded-lg border text-[12px] outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <option value="all">Mọi trạng thái</option>
            <option value="ready">Sẵn sàng</option>
            <option value="draft">Bản nháp</option>
          </select>
        </div>

        {/* 2-Pane Editorial Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Scrollable Stage & Lesson Selector */}
          <aside
            className="lg:col-span-5 rounded-2xl border overflow-hidden lg:max-h-[calc(100vh-230px)] lg:overflow-y-auto"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            {filteredStages.length === 0 ? (
              <p className="p-6 text-center text-[13px]" style={{ color: 'var(--text-muted)' }}>
                Không tìm thấy bài phù hợp.
              </p>
            ) : (
              filteredStages.map(({ checkpoint, stageLessons }) => (
                <div
                  key={checkpoint.id}
                  className="border-b last:border-b-0"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div
                    className="px-3.5 py-2 flex items-center justify-between text-[11px] font-mono-ref sticky top-0 z-10"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      color: 'var(--text-subtle)',
                    }}
                  >
                    <span className="font-semibold uppercase tracking-[0.12em]" style={{ color: 'var(--accent)' }}>
                      Chặng {checkpoint.stage}
                    </span>
                    <span>Nhìn lại · {checkpoint.unlockDateDisplay}</span>
                  </div>

                  <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {stageLessons.map((lesson) => {
                      const active = lesson.id === selectedLesson.id;
                      const isReady = lesson.status === 'ready';
                      return (
                        <button
                          key={lesson.id}
                          type="button"
                          onClick={() => handleSelectLesson(lesson)}
                          className="w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2.5 cursor-pointer transition-colors"
                          style={{
                            backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                            borderLeft: active ? '3px solid var(--accent)' : '3px solid transparent',
                          }}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-6 h-6 rounded-full font-mono-ref text-[11px] font-semibold flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: isReady ? 'var(--sage-soft)' : 'var(--bg-panel)',
                                color: isReady ? 'var(--sage)' : 'var(--text-muted)',
                              }}
                            >
                              {lesson.index}
                            </span>
                            <div className="min-w-0">
                              <div
                                className="text-[13px] font-semibold truncate"
                                style={{ color: 'var(--text-primary)' }}
                              >
                                {lesson.topic}
                              </div>
                              <div
                                className="text-[11px] truncate flex items-center gap-1.5"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                <span>
                                  {lesson.book}: {lesson.principleCode}
                                </span>
                                <span>·</span>
                                <span>{lesson.unlockDateDisplay}</span>
                                {lesson.hasOverride && (
                                  <span style={{ color: 'var(--accent)' }}>• Đã sửa</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <span
                              className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full"
                              style={{
                                backgroundColor: 'var(--bg-panel)',
                                color: 'var(--text-muted)',
                              }}
                            >
                              <User size={9} />
                              {lesson.owner}
                            </span>
                            <span className="flex items-center gap-1 text-[10px]" style={{ color: isReady ? 'var(--sage)' : 'var(--text-subtle)' }}>
                              {lesson.youtubeId && <Film size={10} />}
                              {isReady ? 'Sẵn sàng' : 'Nháp'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </aside>

          {/* RIGHT: Sticky Lesson Editor */}
          <section
            className="lg:col-span-7 rounded-2xl border p-5 sm:p-6 lg:sticky lg:top-16 space-y-5"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            {/* Selected lesson heading */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p
                  className="font-mono-ref text-[10.5px] uppercase tracking-[0.16em]"
                  style={{ color: 'var(--accent)' }}
                >
                  Bài {selectedLesson.index} · Chặng {selectedLesson.stage}
                </p>
                <h2
                  className="font-serif-bible text-2xl font-semibold mt-0.5"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {selectedLesson.topic}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                {selectedLesson.hasOverride && (
                  <button
                    type="button"
                    onClick={() => resetLesson(selectedLesson.id)}
                    title="Đặt lại về dữ liệu gốc"
                    className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-80"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <RotateCcw size={11} />
                    Đặt lại
                  </button>
                )}
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full"
                  style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                >
                  <Check size={11} />
                  Tự lưu nháp
                </span>
              </div>
            </div>

            {/* Editor Tabs */}
            <div
              className="flex gap-1.5 border-b pb-3"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {[
                { id: 'info' as const, label: 'Thông tin & Lịch', icon: BookOpen },
                { id: 'video' as const, label: 'Video & Phụ đề CC', icon: Film },
                { id: 'questions' as const, label: 'Câu hỏi (5)', icon: HelpCircle },
              ].map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className="inline-flex items-center gap-1.5 text-[12.5px] font-medium px-3.5 py-1.5 rounded-full border cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg-panel)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      color: active ? '#FAF9F6' : 'var(--text-muted)',
                    }}
                  >
                    <Icon size={13} />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: Info, Owner, Unlock Date, Status */}
            {tab === 'info' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <label className="space-y-1 block sm:col-span-2">
                    <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      Chủ đề bài học
                    </span>
                    <input
                      type="text"
                      value={selectedLesson.topic}
                      onChange={(e) => updateLesson(selectedLesson.id, { topic: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border text-[13.5px] outline-none"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>

                  <label className="space-y-1 block">
                    <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      Sách
                    </span>
                    <input
                      type="text"
                      value={selectedLesson.book}
                      onChange={(e) => updateLesson(selectedLesson.id, { book: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border text-[13px] outline-none"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>

                  <label className="space-y-1 block">
                    <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      Mã nguyên tắc (NT#)
                    </span>
                    <input
                      type="text"
                      value={selectedLesson.principleCode}
                      onChange={(e) =>
                        updateLesson(selectedLesson.id, { principleCode: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border text-[13px] font-mono-ref outline-none"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>

                  <label className="space-y-1 block">
                    <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      Đoạn Kinh Thánh thực tế
                    </span>
                    <input
                      type="text"
                      value={selectedLesson.passageRef ?? ''}
                      placeholder="vd: Rô-ma 10"
                      onChange={(e) =>
                        updateLesson(selectedLesson.id, { passageRef: e.target.value || null })
                      }
                      className="w-full px-3 py-2 rounded-xl border text-[13px] outline-none"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>

                  <label className="space-y-1 block">
                    <span className="text-[11.5px] font-semibold inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                      <Calendar size={12} />
                      Ngày mở khóa
                    </span>
                    <input
                      type="date"
                      value={selectedLesson.unlockDate}
                      onChange={(e) =>
                        updateLesson(selectedLesson.id, { unlockDate: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border text-[13px] font-mono-ref outline-none"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>
                </div>

                {/* Assign Owner */}
                <div className="space-y-1.5">
                  <span className="text-[11.5px] font-semibold block" style={{ color: 'var(--text-muted)' }}>
                    Phân công người soạn
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {OWNERS.map((owner) => {
                      const active = selectedLesson.owner === owner;
                      return (
                        <button
                          key={owner}
                          type="button"
                          onClick={() => updateLesson(selectedLesson.id, { owner })}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border text-[12.5px] font-semibold cursor-pointer transition-colors"
                          style={{
                            backgroundColor: active ? 'var(--accent)' : 'var(--bg-panel)',
                            borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                            color: active ? '#FAF9F6' : 'var(--text-primary)',
                          }}
                        >
                          <User size={12} />
                          {owner}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Status Toggle */}
                <div className="space-y-1.5">
                  <span className="text-[11.5px] font-semibold block" style={{ color: 'var(--text-muted)' }}>
                    Trạng thái phát hành
                  </span>
                  <div className="flex gap-2">
                    {(
                      [
                        { id: 'draft', label: 'Bản nháp' },
                        { id: 'ready', label: 'Sẵn sàng học' },
                      ] as const
                    ).map((s) => {
                      const active = selectedLesson.status === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => updateLesson(selectedLesson.id, { status: s.id })}
                          className="px-4 py-1.5 rounded-full border text-[12.5px] font-semibold cursor-pointer transition-colors"
                          style={{
                            backgroundColor:
                              active && s.id === 'ready'
                                ? 'var(--sage)'
                                : active
                                  ? 'var(--accent)'
                                  : 'var(--bg-panel)',
                            borderColor:
                              active && s.id === 'ready'
                                ? 'var(--sage)'
                                : active
                                  ? 'var(--accent)'
                                  : 'var(--border-subtle)',
                            color: active ? '#FAF9F6' : 'var(--text-muted)',
                          }}
                        >
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Video & Subtitle Resolver */}
            {tab === 'video' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Link2
                      size={14}
                      className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      style={{ color: 'var(--text-subtle)' }}
                    />
                    <input
                      type="text"
                      value={videoUrlDraft || selectedLesson.youtubeUrl || ''}
                      onChange={(e) => setVideoUrlDraft(e.target.value)}
                      placeholder="https://youtu.be/..."
                      className="w-full pl-8 pr-3 py-2 rounded-xl border text-[13px] outline-none"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={resolving}
                    onClick={handleResolveVideo}
                    className="tactile-btn inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {resolving ? <Loader2 size={13} className="animate-spin" /> : <Film size={13} />}
                    Lấy info &amp; tải phụ đề
                  </button>
                </div>

                {resolveErr && (
                  <div
                    className="flex items-start gap-2 rounded-xl border px-3 py-2 text-[12px]"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--accent)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <AlertCircle size={14} className="shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                    <span>{resolveErr}</span>
                  </div>
                )}

                {resolveMsg && (
                  <div
                    className="flex items-center gap-2 rounded-xl border px-3 py-2 text-[12px]"
                    style={{
                      backgroundColor: 'var(--sage-soft)',
                      borderColor: 'var(--sage)',
                      color: 'var(--sage)',
                    }}
                  >
                    <CheckCircle2 size={14} />
                    <span>{resolveMsg}</span>
                  </div>
                )}

                {selectedLesson.youtubeId && (
                  <div className="space-y-3">
                    <div className="aspect-video w-full rounded-xl overflow-hidden border" style={{ borderColor: 'var(--border-subtle)' }}>
                      <iframe
                        src={`https://www.youtube.com/embed/${selectedLesson.youtubeId}`}
                        title={selectedLesson.topic}
                        className="w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                    <div
                      className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11.5px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <div className="px-3 py-2 rounded-lg border" style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}>
                        <div className="text-[10px]" style={{ color: 'var(--text-subtle)' }}>YouTube ID</div>
                        <div className="font-mono-ref font-medium" style={{ color: 'var(--text-primary)' }}>
                          {selectedLesson.youtubeId}
                        </div>
                      </div>
                      <div className="px-3 py-2 rounded-lg border" style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}>
                        <div className="text-[10px]" style={{ color: 'var(--text-subtle)' }}>Thời lượng</div>
                        <div className="font-mono-ref font-medium" style={{ color: 'var(--text-primary)' }}>
                          {formatDuration(selectedLesson.videoDurationSec)}
                        </div>
                      </div>
                      <div className="px-3 py-2 rounded-lg border col-span-2 sm:col-span-1" style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}>
                        <div className="text-[10px]" style={{ color: 'var(--text-subtle)' }}>File phụ đề</div>
                        <div className="font-mono-ref truncate" style={{ color: 'var(--text-primary)' }}>
                          {selectedLesson.vttPath ?? '—'}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: Editable 5 IBS Questions */}
            {tab === 'questions' && (
              <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-1">
                {(
                  [
                    {
                      key: 'studyQuestions' as const,
                      title: '3 Thẻ Quan Sát (Phần Đọc KT)',
                    },
                    {
                      key: 'videoQuestions' as const,
                      title: '2 Thẻ Giải Nghĩa & Áp Dụng (Phần Video)',
                    },
                  ] as const
                ).map((group) => (
                  <div key={group.key} className="space-y-3">
                    <h3
                      className="text-xs font-semibold uppercase tracking-[0.12em]"
                      style={{ color: 'var(--accent)' }}
                    >
                      {group.title}
                    </h3>

                    {selectedLesson[group.key].map((q, qi) => (
                      <div
                        key={q.id}
                        className="rounded-xl border p-3.5 space-y-2.5"
                        style={{
                          backgroundColor: 'var(--bg-panel)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <select
                            value={q.kind}
                            onChange={(e) =>
                              updateQuestionList(group.key, qi, {
                                kind: e.target.value as QuestionKind,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg border text-[12px] outline-none"
                            style={{
                              backgroundColor: 'var(--bg-card)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            {QUESTION_KINDS.map((k) => (
                              <option key={k.value} value={k.value}>
                                {k.label}
                              </option>
                            ))}
                          </select>

                          <input
                            type="text"
                            value={q.tag}
                            onChange={(e) =>
                              updateQuestionList(group.key, qi, { tag: e.target.value })
                            }
                            placeholder="Nhãn câu hỏi..."
                            className="px-2.5 py-1.5 rounded-lg border text-[12px] outline-none"
                            style={{
                              backgroundColor: 'var(--bg-card)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-primary)',
                            }}
                          />
                        </div>

                        <textarea
                          rows={2}
                          value={q.prompt}
                          onChange={(e) =>
                            updateQuestionList(group.key, qi, { prompt: e.target.value })
                          }
                          placeholder="Nội dung câu hỏi..."
                          className="w-full px-3 py-2 rounded-lg border text-[12.5px] outline-none resize-none"
                          style={{
                            backgroundColor: 'var(--bg-card)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        />

                        {(q.kind === 'choice' || q.kind === 'multi') && (
                          <div className="space-y-1.5">
                            {q.options.map((opt, oi) => (
                              <div key={opt.id} className="flex items-center gap-2">
                                <input
                                  type={q.kind === 'choice' ? 'radio' : 'checkbox'}
                                  name={`${q.id}-correct`}
                                  checked={Boolean(opt.isCorrect)}
                                  onChange={() => {
                                    const nextOpts = q.options.map((o, idx) =>
                                      q.kind === 'choice'
                                        ? { ...o, isCorrect: idx === oi }
                                        : idx === oi
                                          ? { ...o, isCorrect: !o.isCorrect }
                                          : o,
                                    );
                                    updateQuestionList(group.key, qi, { options: nextOpts });
                                  }}
                                  title="Đáp án đúng"
                                  className="cursor-pointer accent-[var(--sage)]"
                                />
                                <input
                                  type="text"
                                  value={opt.label}
                                  onChange={(e) => {
                                    const nextOpts = q.options.map((o, idx) =>
                                      idx === oi ? { ...o, label: e.target.value } : o,
                                    );
                                    updateQuestionList(group.key, qi, { options: nextOpts });
                                  }}
                                  placeholder={`Lựa chọn ${String.fromCharCode(65 + oi)}...`}
                                  className="flex-1 px-2.5 py-1 rounded-lg border text-[12px] outline-none"
                                  style={{
                                    backgroundColor: 'var(--bg-card)',
                                    borderColor: 'var(--border-subtle)',
                                    color: 'var(--text-primary)',
                                  }}
                                />
                                {q.options.length > 2 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const nextOpts = q.options.filter((_, idx) => idx !== oi);
                                      updateQuestionList(group.key, qi, { options: nextOpts });
                                    }}
                                    aria-label="Xóa lựa chọn"
                                    className="p-1 cursor-pointer opacity-60 hover:opacity-100"
                                    style={{ color: 'var(--text-muted)' }}
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </div>
                            ))}
                            <button
                              type="button"
                              onClick={() => {
                                const nextId = `opt-${Date.now()}`;
                                updateQuestionList(group.key, qi, {
                                  options: [
                                    ...q.options,
                                    { id: nextId, label: '', isCorrect: false },
                                  ],
                                });
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer hover:opacity-80"
                              style={{ color: 'var(--accent)' }}
                            >
                              <Plus size={12} />
                              Thêm lựa chọn
                            </button>
                          </div>
                        )}

                        <input
                          type="text"
                          value={q.insight}
                          onChange={(e) =>
                            updateQuestionList(group.key, qi, { insight: e.target.value })
                          }
                          placeholder="Ghi chú đọc hiểu / giải thích đáp án (tùy chọn)..."
                          className="w-full px-2.5 py-1.5 rounded-lg border text-[11.5px] outline-none"
                          style={{
                            backgroundColor: 'var(--bg-card)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-muted)',
                          }}
                        />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
        </>
        )}
      </main>
    </div>
  );
}
