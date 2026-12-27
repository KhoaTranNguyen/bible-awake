import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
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
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { TopNav } from '../components/TopNav';
import {
  REWIND_CHECKPOINTS,
  isLessonDateUnlocked,
  type CurriculumOwner,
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
type DerivedStatus = 'untouched' | 'draft' | 'ready';
type StatusFilter = 'all' | DerivedStatus;

const STATUS_META: Record<DerivedStatus, { label: string; bg: string; color: string }> = {
  untouched: { label: 'Chưa edit', bg: 'var(--bg-panel)', color: 'var(--text-subtle)' },
  draft: { label: 'Bản nháp', bg: 'var(--accent-soft)', color: 'var(--accent)' },
  ready: { label: 'Sẵn sàng học', bg: 'var(--sage-soft)', color: 'var(--sage)' },
};

function formatIsoToDmy(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function getDerivedStatus(lesson: MergedAdminLesson): DerivedStatus {
  const hasRealContent =
    Boolean(lesson.passageRef?.trim()) &&
    Boolean(lesson.youtubeId) &&
    (lesson.status === 'ready' ||
      lesson.studyQuestions.some((q) => q.prompt.trim().length > 0));
  if (hasRealContent && isLessonDateUnlocked(lesson.unlockDate)) {
    return 'ready';
  }
  if (lesson.hasOverride || hasRealContent) {
    return 'draft';
  }
  return 'untouched';
}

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
  const {
    overrides,
    rewindOverrides,
    customStages,
    customLessons,
    updateLesson,
    updateRewind,
    addStage,
    deleteCustomStage,
    addLessonToStage,
    deleteCustomLesson,
    resetLesson,
  } = useAdminStore();
  const customLessonIds = useMemo(
    () => new Set(customLessons.map((l) => l.id)),
    [customLessons],
  );
  const customStageNumbers = useMemo(
    () => new Set(customStages.map((s) => s.stage)),
    [customStages],
  );
  const [editingRewindStage, setEditingRewindStage] = useState<number | null>(null);
  const lessons = useMemo(
    () => getAllMergedLessons(overrides, customLessons),
    [overrides, customLessons],
  );
  const allCheckpoints = useMemo(
    () => [
      ...REWIND_CHECKPOINTS,
      ...customStages.map((s) => ({
        ...s,
        afterLessonIndex: 0,
        lessonIds: [] as string[],
        topics: [] as string[],
        status: 'draft' as const,
      })),
    ],
    [customStages],
  );

  // Default to Stage Accordion List; clicking any lesson opens the 2-column Editor popup
  const [viewMode, setViewMode] = useState<AdminViewMode>('stages');
  const [editorPopupOpen, setEditorPopupOpen] = useState(false);
  const [openStages, setOpenStages] = useState<Record<number, boolean>>({ 1: true, 2: true });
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
    const untouched = lessons.filter((l) => getDerivedStatus(l) === 'untouched').length;
    const draft = lessons.filter((l) => getDerivedStatus(l) === 'draft').length;
    const ready = lessons.filter((l) => getDerivedStatus(l) === 'ready').length;
    return {
      total: lessons.length,
      stages: allCheckpoints.length,
      untouched,
      draft,
      ready,
    };
  }, [lessons, allCheckpoints]);

  useEffect(() => {
    if (!editorPopupOpen && editingRewindStage === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditorPopupOpen(false);
        setEditingRewindStage(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editorPopupOpen, editingRewindStage]);

  const filteredStages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allCheckpoints
      .filter((cp) => stageFilter === 0 || cp.stage === stageFilter)
      .map((cp) => {
        const stageLessons = lessons.filter((l) => {
          if (l.stage !== cp.stage) return false;
          if (ownerFilter !== 'all' && l.owner !== ownerFilter) return false;
          if (statusFilter !== 'all' && getDerivedStatus(l) !== statusFilter) return false;
          if (q) {
            const hay =
              `${l.index} ${l.topic} ${l.book} ${l.principleCode} ${l.owner} ${l.passageRef ?? ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });
        return { checkpoint: cp, stageLessons };
      })
      .filter((s) => s.stageLessons.length > 0 || (!q && ownerFilter === 'all' && statusFilter === 'all'));
  }, [allCheckpoints, lessons, search, stageFilter, ownerFilter, statusFilter]);

  const handleSelectLesson = (lesson: MergedAdminLesson, openPopup = false) => {
    setSelectedId(lesson.id);
    setVideoUrlDraft(lesson.youtubeUrl ?? '');
    setResolveErr(null);
    setResolveMsg(null);
    if (openPopup) setEditorPopupOpen(true);
  };

  useEffect(() => {
    setVideoUrlDraft(selectedLesson.youtubeUrl ?? '');
    setResolveErr(null);
    setResolveMsg(null);
  }, [selectedLesson.id, selectedLesson.youtubeUrl]);

  const handleAddStage = () => {
    const created = addStage();
    setSearch('');
    setStageFilter(0);
    setOwnerFilter('all');
    setStatusFilter('all');
    setOpenStages((prev) => ({ ...prev, [created.stage]: true }));
  };

  const handleAddLesson = (stage: number) => {
    const created = addLessonToStage(stage);
    setOpenStages((prev) => ({ ...prev, [stage]: true }));
    setSelectedId(created.id);
    setVideoUrlDraft('');
    setTab('info');
    setEditorPopupOpen(true);
  };

  const handleResolveVideo = async () => {
    const target = videoUrlDraft.trim();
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
        {/* Generalized Evergreen Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5 pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="space-y-3">
            <div>
              <h1
                className="font-serif-bible text-2xl sm:text-3xl font-semibold tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                Quản lý lộ trình
              </h1>
              <p className="text-[12.5px] font-mono-ref mt-0.5" style={{ color: 'var(--text-subtle)' }}>
                {stats.stages} chặng · {stats.total} bài
              </p>
            </div>

            {/* 2-mode layout switcher */}
            <div
              className="inline-flex items-center p-1 rounded-full border gap-1"
              style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
              role="tablist"
              aria-label="Chế độ hiển thị trang quản trị"
            >
              {[
                { id: 'stages' as const, label: 'Danh sách chặng', icon: LayoutList },
                { id: 'editor' as const, label: 'Trình soạn 2 cột', icon: PanelLeft },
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

          {/* Compact interactive status summary pills (click to filter) */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'untouched', count: stats.untouched },
                { id: 'draft', count: stats.draft },
                { id: 'ready', count: stats.ready },
              ] as const
            ).map((item) => {
              const meta = STATUS_META[item.id];
              const active = statusFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStatusFilter(active ? 'all' : item.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[12px] cursor-pointer transition-all"
                  style={{
                    backgroundColor: active ? meta.color : meta.bg,
                    borderColor: active ? meta.color : 'var(--border-subtle)',
                    color: active ? '#FAF9F6' : meta.color,
                  }}
                >
                  <span className="font-medium">{meta.label}</span>
                  <span className="font-mono-ref font-semibold">{item.count}</span>
                </button>
              );
            })}
          </div>
        </header>

        {viewMode === 'stages' && (
          <section className="space-y-4">
            {/* Stage Management Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'Quân', 'Khoa', 'Giao'] as const).map((o) => {
                  const active = ownerFilter === o;
                  return (
                    <button
                      key={o}
                      type="button"
                      onClick={() => setOwnerFilter(o)}
                      className="text-[12px] font-medium px-3 py-1.5 rounded-full border cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'var(--bg-card)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                        color: active ? '#FAF9F6' : 'var(--text-muted)',
                      }}
                    >
                      {o === 'all' ? `Tất cả (${stats.total})` : o}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleAddStage}
                className="tactile-btn inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-4 py-2 rounded-full cursor-pointer"
              >
                <Plus size={14} strokeWidth={2.2} />
                Thêm chặng mới
              </button>
            </div>

            {/* Stage Accordions (with + Thêm bài inside each stage; click lesson -> opens 2-column editor popup) */}
            <div className="space-y-3">
              {filteredStages.length === 0 ? (
                <div
                  className="rounded-2xl border p-8 text-center space-y-3"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                >
                  <p className="text-[13.5px]" style={{ color: 'var(--text-muted)' }}>
                    Không có chặng nào khớp bộ lọc hiện tại.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setStageFilter(0);
                      setOwnerFilter('all');
                      setStatusFilter('all');
                    }}
                    className="tactile-pill text-[12.5px] font-medium px-4 py-1.5 rounded-full cursor-pointer"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Đặt lại bộ lọc
                  </button>
                </div>
              ) : filteredStages.map(({ checkpoint, stageLessons }) => {
                const isOpen =
                  search.trim() !== '' ||
                  ownerFilter !== 'all' ||
                  statusFilter !== 'all' ||
                  Boolean(openStages[checkpoint.stage]);
                const readyCount = stageLessons.filter((l) => getDerivedStatus(l) === 'ready').length;
                const draftCount = stageLessons.filter((l) => getDerivedStatus(l) === 'draft').length;
                return (
                  <div
                    key={checkpoint.id}
                    className="rounded-2xl border overflow-hidden"
                    style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenStages((prev) => ({
                          ...prev,
                          [checkpoint.stage]: !prev[checkpoint.stage],
                        }))
                      }
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-90"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="font-mono-ref text-[11px] font-semibold uppercase tracking-[0.14em]"
                            style={{ color: 'var(--accent)' }}
                          >
                            Chặng {checkpoint.stage}
                          </span>
                          <span className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                            {stageLessons.length} bài
                          </span>
                          {draftCount > 0 && (
                            <span
                              className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                            >
                              {draftCount} bản nháp
                            </span>
                          )}
                          {readyCount > 0 && (
                            <span
                              className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                            >
                              {readyCount} sẵn sàng
                            </span>
                          )}
                        </div>
                        <p className="text-[13px] mt-1 truncate" style={{ color: 'var(--text-muted)' }}>
                          {stageLessons.length > 0
                            ? stageLessons.map((l) => l.topic).join(' · ')
                            : 'Chặng mới — bấm mở để thêm bài học'}
                        </p>
                      </div>

                      {isOpen ? (
                        <ChevronUp size={16} style={{ color: 'var(--text-subtle)' }} />
                      ) : (
                        <ChevronDown size={16} style={{ color: 'var(--text-subtle)' }} />
                      )}
                    </button>

                    {isOpen && (
                      <div
                        className="px-4 pb-4 pt-2 border-t space-y-2"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        {stageLessons.map((lesson) => {
                          const derived = getDerivedStatus(lesson);
                          const statusMeta = STATUS_META[derived];
                          return (
                            <button
                              key={lesson.id}
                              type="button"
                              onClick={() => handleSelectLesson(lesson, true)}
                              className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-colors hover:opacity-90"
                              style={{
                                backgroundColor:
                                  derived === 'untouched' ? 'var(--bg-panel)' : 'var(--bg-canvas)',
                                borderColor:
                                  derived === 'ready'
                                    ? 'var(--sage)'
                                    : derived === 'draft'
                                      ? 'var(--accent)'
                                      : 'var(--border-subtle)',
                              }}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  className="w-7 h-7 rounded-full font-mono-ref text-[11.5px] font-semibold flex items-center justify-center shrink-0"
                                  style={{
                                    backgroundColor:
                                      derived === 'ready'
                                        ? 'var(--sage)'
                                        : derived === 'draft'
                                          ? 'var(--accent)'
                                          : 'var(--bg-card)',
                                    color: derived === 'untouched' ? 'var(--text-subtle)' : '#FAF9F6',
                                    border:
                                      derived === 'untouched'
                                        ? '1px solid var(--border-subtle)'
                                        : 'none',
                                  }}
                                >
                                  {lesson.index}
                                </span>
                                <div className="min-w-0">
                                  <p
                                    className="text-[13.5px] font-semibold truncate"
                                    style={{ color: 'var(--text-primary)' }}
                                  >
                                    {lesson.topic}
                                  </p>
                                  <p
                                    className="text-[11.5px] truncate"
                                    style={{ color: 'var(--text-muted)' }}
                                  >
                                    {lesson.book}: {lesson.principleCode}
                                    {lesson.youtubeId ? ' · Có Video' : ' · Chưa có Video'}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-col items-end gap-1 shrink-0">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full whitespace-nowrap"
                                    style={{ backgroundColor: statusMeta.bg, color: statusMeta.color }}
                                  >
                                    {statusMeta.label}
                                  </span>
                                  <span
                                    className="inline-flex items-center gap-1 text-[10.5px] font-medium px-2 py-0.5 rounded-full"
                                    style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-muted)' }}
                                  >
                                    <User size={10} />
                                    {lesson.owner}
                                  </span>
                                </div>
                                <span
                                  className="font-mono-ref text-[10px]"
                                  style={{ color: 'var(--text-subtle)' }}
                                >
                                  {lesson.unlockDateDisplay}
                                </span>
                              </div>
                            </button>
                          );
                        })}

                        {/* Rewind Milestone Editor + Add Lesson + Delete Custom Stage */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-dashed" style={{ borderColor: 'var(--border-subtle)' }}>
                          <button
                            type="button"
                            onClick={() => setEditingRewindStage(checkpoint.stage)}
                            className="inline-flex items-center gap-2 text-[12px] font-medium px-2.5 py-1 rounded-full cursor-pointer transition-opacity hover:opacity-80"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent)',
                            }}
                          >
                            <Sparkles size={13} />
                            Soạn {rewindOverrides[checkpoint.stage]?.title || checkpoint.title}
                          </button>

                          <div className="flex items-center gap-1.5">
                            {customStageNumbers.has(checkpoint.stage) && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Xóa Chặng ${checkpoint.stage} và các bài bên trong?`)) {
                                    if (selectedLesson.stage === checkpoint.stage) {
                                      const fallbackId =
                                        lessons.find((l) => l.stage !== checkpoint.stage)?.id ?? '';
                                      setSelectedId(fallbackId);
                                      setEditorPopupOpen(false);
                                    }
                                    deleteCustomStage(checkpoint.stage);
                                  }
                                }}
                                className="inline-flex items-center gap-1 text-[11.5px] font-medium px-2.5 py-1.5 rounded-full border cursor-pointer hover:opacity-80"
                                style={{
                                  backgroundColor: 'var(--bg-panel)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-muted)',
                                }}
                              >
                                <Trash2 size={12} />
                                Xóa chặng
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleAddLesson(checkpoint.stage)}
                              className="inline-flex items-center gap-1.5 text-[12px] font-semibold px-3 py-1.5 rounded-full border cursor-pointer hover:opacity-85"
                              style={{
                                backgroundColor: 'var(--bg-canvas)',
                                borderColor: 'var(--accent)',
                                color: 'var(--accent)',
                              }}
                            >
                              <Plus size={13} />
                              Thêm bài vào Chặng {checkpoint.stage}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {(viewMode === 'editor' || editorPopupOpen) && (
        <div
          className={
            viewMode === 'stages'
              ? 'fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/50 backdrop-blur-[2px]'
              : ''
          }
          onClick={(e) => {
            if (viewMode === 'stages' && e.target === e.currentTarget) {
              setEditorPopupOpen(false);
            }
          }}
        >
        <div
          className={
            viewMode === 'stages'
              ? 'w-full max-w-[1260px] max-h-[92vh] overflow-y-auto rounded-3xl border p-4 sm:p-6'
              : ''
          }
          style={
            viewMode === 'stages'
              ? {
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  boxShadow: 'var(--shadow-popover)',
                }
              : undefined
          }
        >
        {viewMode === 'stages' && (
          <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <div>
              <p className="font-mono-ref text-[10.5px] uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
                Trình soạn 2 cột · Chế độ popup
              </p>
              <h2 className="font-serif-bible text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                Chỉnh sửa bài {selectedLesson.index}: {selectedLesson.topic}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setEditorPopupOpen(false)}
              title="Đóng (Esc)"
              aria-label="Đóng trình soạn bài"
              className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer hover:opacity-75"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <X size={15} strokeWidth={2.2} />
            </button>
          </div>
        )}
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
            <option value={0}>Tất cả chặng ({allCheckpoints.length})</option>
            {allCheckpoints.map((cp) => (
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
            <option value="untouched">Chưa edit</option>
            <option value="draft">Bản nháp</option>
            <option value="ready">Sẵn sàng học</option>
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
                    <span>
                      Nhìn lại ·{' '}
                      {rewindOverrides[checkpoint.stage]?.unlockDate
                        ? formatIsoToDmy(rewindOverrides[checkpoint.stage]!.unlockDate!)
                        : checkpoint.unlockDateDisplay}
                    </span>
                  </div>

                  <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {stageLessons.map((lesson) => {
                      const active = lesson.id === selectedLesson.id;
                      const derived = getDerivedStatus(lesson);
                      const statusMeta = STATUS_META[derived];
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
                                backgroundColor: statusMeta.bg,
                                color: statusMeta.color,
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
                            <span
                              className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full"
                              style={{
                                backgroundColor: STATUS_META[getDerivedStatus(lesson)].bg,
                                color: STATUS_META[getDerivedStatus(lesson)].color,
                              }}
                            >
                              {lesson.youtubeId && <Film size={10} />}
                              {STATUS_META[getDerivedStatus(lesson)].label}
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
                {customLessonIds.has(selectedLesson.id) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Xóa "${selectedLesson.topic}"?`)) {
                        const fallbackId = lessons.find((l) => l.id !== selectedLesson.id)?.id ?? '';
                        deleteCustomLesson(selectedLesson.id);
                        setSelectedId(fallbackId);
                        setEditorPopupOpen(false);
                      }
                    }}
                    title="Xóa bài mới tạo"
                    className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-80"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <Trash2 size={11} />
                    Xóa bài
                  </button>
                )}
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
                      onChange={(e) => {
                        if (!e.target.value) return;
                        updateLesson(selectedLesson.id, { unlockDate: e.target.value });
                      }}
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

                {/* Auto-derived Status (no manual toggle needed) */}
                <div
                  className="rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="space-y-0.5">
                    <span className="text-[11.5px] font-semibold block" style={{ color: 'var(--text-muted)' }}>
                      Trạng thái (tự động)
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                      {getDerivedStatus(selectedLesson) === 'ready'
                        ? 'Đã đến ngày mở khóa và có đủ nội dung.'
                        : getDerivedStatus(selectedLesson) === 'draft'
                          ? `Đang biên soạn · tự mở ngày ${selectedLesson.unlockDateDisplay}.`
                          : `Chưa ai chỉnh sửa · lịch mở ngày ${selectedLesson.unlockDateDisplay}.`}
                    </span>
                  </div>
                  {(() => {
                    const meta = STATUS_META[getDerivedStatus(selectedLesson)];
                    return (
                      <span
                        className="text-[11.5px] font-semibold px-3 py-1 rounded-full whitespace-nowrap"
                        style={{ backgroundColor: meta.bg, color: meta.color }}
                      >
                        {meta.label}
                      </span>
                    );
                  })()}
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
                      value={videoUrlDraft}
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
        </div>
        </div>
        )}

        {/* Rewind Checkpoint Manual Editor Modal */}
        {editingRewindStage !== null && (() => {
          const cp = allCheckpoints.find((c) => c.stage === editingRewindStage);
          if (!cp) return null;
          const rw = rewindOverrides[editingRewindStage] ?? {};
          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
              onClick={(e) => {
                if (e.target === e.currentTarget) setEditingRewindStage(null);
              }}
            >
              <div
                className="w-full max-w-[560px] max-h-[90vh] overflow-y-auto rounded-3xl border p-6 space-y-4"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  boxShadow: 'var(--shadow-popover)',
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p
                      className="font-mono-ref text-[10.5px] uppercase tracking-[0.16em]"
                      style={{ color: 'var(--accent)' }}
                    >
                      Biên soạn mốc Nhìn lại
                    </p>
                    <h2
                      className="font-serif-bible text-xl font-semibold mt-0.5"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      Chặng {editingRewindStage}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingRewindStage(null)}
                    aria-label="Đóng trình soạn Nhìn lại"
                    className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer hover:opacity-75"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <X size={15} strokeWidth={2.2} />
                  </button>
                </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                        Tiêu đề mốc
                      </span>
                      <input
                        type="text"
                        value={rw.title ?? cp.title}
                        onChange={(e) => updateRewind(editingRewindStage, { title: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border text-[13px] outline-none"
                        style={{
                          backgroundColor: 'var(--bg-panel)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                        Ngày mở khóa
                      </span>
                      <input
                        type="date"
                        value={rw.unlockDate ?? cp.unlockDate}
                        onChange={(e) =>
                          updateRewind(editingRewindStage, { unlockDate: e.target.value })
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

                  <label className="block space-y-1">
                    <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      Thông điệp chủ đề chặng
                    </span>
                    <input
                      type="text"
                      value={rw.subtitle ?? ''}
                      placeholder="vd: Ba bước đi, một sợi chỉ"
                      onChange={(e) => updateRewind(editingRewindStage, { subtitle: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border text-[13px] outline-none"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      Sợi chỉ đỏ 1 (Bài 1 → Bài 2)
                    </span>
                    <textarea
                      rows={2}
                      value={rw.threadInsight1 ?? ''}
                      placeholder="Ý liên kết giữa bài đầu và bài giữa trong chặng..."
                      onChange={(e) =>
                        updateRewind(editingRewindStage, { threadInsight1: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border text-[12.5px] outline-none resize-none"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      Sợi chỉ đỏ 2 (Bài 2 → Bài 3)
                    </span>
                    <textarea
                      rows={2}
                      value={rw.threadInsight2 ?? ''}
                      placeholder="Ý liên kết giữa bài giữa và bài cuối trong chặng..."
                      onChange={(e) =>
                        updateRewind(editingRewindStage, { threadInsight2: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border text-[12.5px] outline-none resize-none"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="block space-y-1">
                      <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                        Tham chiếu câu neo
                      </span>
                      <input
                        type="text"
                        value={rw.fallbackAnchorRef ?? ''}
                        placeholder="vd: Rô-ma 10:9"
                        onChange={(e) =>
                          updateRewind(editingRewindStage, { fallbackAnchorRef: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border text-[12.5px] font-mono-ref outline-none"
                        style={{
                          backgroundColor: 'var(--bg-panel)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      />
                    </label>

                    <label className="block space-y-1 sm:col-span-2">
                      <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                        Câu Kinh Thánh neo mặc định
                      </span>
                      <input
                        type="text"
                        value={rw.fallbackAnchorText ?? ''}
                        placeholder="Nội dung câu Kinh Thánh gợi ý..."
                        onChange={(e) =>
                          updateRewind(editingRewindStage, { fallbackAnchorText: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border text-[12.5px] outline-none"
                        style={{
                          backgroundColor: 'var(--bg-panel)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full"
                    style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                  >
                    <Check size={11} />
                    Tự lưu nháp
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingRewindStage(null)}
                    className="tactile-btn text-[12.5px] font-semibold px-5 py-2 rounded-full cursor-pointer"
                  >
                    Xong
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </main>
    </div>
  );
}
