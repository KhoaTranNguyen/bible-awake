import { useEffect, useState } from 'react';
import { Check, Loader2, Trash2 } from 'lucide-react';
import { useAdminStore } from '../store/useAdminStore';
import { getStageWindow } from '../lib/progress';
import { isAwsConfigured } from '../lib/awsAuth';
import { awsApi, isAwsApiConfigured } from '../lib/apiClient';

interface StageIntroInlineEditorProps {
  stage: number;
  defaultTitle: string;
  defaultSummary: string;
  defaultVerse?: string;
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveRef?: React.MutableRefObject<(() => Promise<void>) | null>;
  registerDiscardRef?: React.MutableRefObject<(() => void) | null>;
}

export function StageIntroInlineEditor({
  stage,
  defaultTitle,
  defaultSummary,
  defaultVerse = '',
  onDirtyChange,
  registerSaveRef,
  registerDiscardRef,
}: StageIntroInlineEditorProps) {
  const savedIntro = useAdminStore((s) => s.stageIntroOverrides[stage]);
  const updateStageIntro = useAdminStore((s) => s.updateStageIntro);

  const initialTitle = savedIntro?.title !== undefined ? savedIntro.title : defaultTitle;
  const initialSummary = savedIntro?.summary !== undefined ? savedIntro.summary : defaultSummary;
  const initialVerse = savedIntro?.verse !== undefined ? savedIntro.verse : defaultVerse;
  const stageDefaults = getStageWindow(stage, {});
  const initialStartDate = savedIntro?.startDate?.trim() || stageDefaults.startDate;
  const initialEndDate = savedIntro?.endDate?.trim() || stageDefaults.endDate;

  const [title, setTitle] = useState(initialTitle);
  const [summary, setSummary] = useState(initialSummary);
  const [verse, setVerse] = useState(initialVerse);
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const isDirty =
    title !== initialTitle ||
    summary !== initialSummary ||
    verse !== initialVerse ||
    startDate !== initialStartDate ||
    endDate !== initialEndDate;

  // Keep draft synced when remote store updates and user has no unsaved edits
  useEffect(() => {
    if (!isDirty) {
      setTitle(initialTitle);
      setSummary(initialSummary);
      setVerse(initialVerse);
      setStartDate(initialStartDate);
      setEndDate(initialEndDate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTitle, initialSummary, initialVerse, initialStartDate, initialEndDate]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const previewTitle = title.trim();
  const previewSummary = summary.trim();
  const previewVerse = verse.trim();

  const handleSave = async (next: {
    title: string;
    summary: string;
    verse: string;
    startDate?: string;
    endDate?: string;
  }) => {
    setSaveError(null);
    setSavedFlash(false);
    const payload = {
      title: next.title,
      summary: next.summary,
      verse: next.verse,
      startDate: next.startDate ?? startDate,
      endDate: next.endDate ?? endDate,
    };
    if (isAwsConfigured && isAwsApiConfigured) {
      setSaving(true);
      try {
        await awsApi.saveStage(stage, {
          stageIntro: payload,
        });
      } catch (err) {
        setSaveError(
          err instanceof Error
            ? `Chưa lưu được lên DynamoDB: ${err.message}`
            : 'Chưa lưu được lên DynamoDB. Vui lòng thử lại.',
        );
        setSaving(false);
        return;
      } finally {
        setSaving(false);
      }
    }
    updateStageIntro(stage, payload);
    setSavedFlash(true);
    setConfirmingClear(false);
    window.setTimeout(() => setSavedFlash(false), 1800);
  };

  const handleDiscard = () => {
    setTitle(initialTitle);
    setSummary(initialSummary);
    setVerse(initialVerse);
    setStartDate(initialStartDate);
    setEndDate(initialEndDate);
    setConfirmingClear(false);
    setSaveError(null);
  };

  useEffect(() => {
    if (registerSaveRef) {
      registerSaveRef.current = () => handleSave({ title, summary, verse, startDate, endDate });
    }
    if (registerDiscardRef) {
      registerDiscardRef.current = handleDiscard;
    }
  });

  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
      if (registerSaveRef) registerSaveRef.current = null;
      if (registerDiscardRef) registerDiscardRef.current = null;
    };
  }, [onDirtyChange, registerSaveRef, registerDiscardRef]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p
            className="font-mono-ref text-[10.5px] uppercase tracking-[0.16em]"
            style={{ color: 'var(--accent)' }}
          >
            Chặng {stage} · Card mở đầu trên Lộ trình
          </p>
          <h2
            className="font-serif-bible text-2xl font-semibold mt-0.5"
            style={{ color: 'var(--text-primary)' }}
          >
            Card mở đầu chặng
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {isDirty && (
            <button
              type="button"
              disabled={saving}
              onClick={handleDiscard}
              className="text-[11px] px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-80 disabled:opacity-50"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-muted)',
              }}
            >
              Hủy nháp
            </button>
          )}
          <button
            type="button"
            disabled={(!isDirty && !saving) || saving}
            onClick={() => handleSave({ title, summary, verse, startDate, endDate })}
            className="tactile-btn inline-flex items-center gap-1 text-[11.5px] font-semibold px-3.5 py-1.5 rounded-full cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {saving ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <Check size={12} strokeWidth={2.4} />
            )}
            {saving ? 'Đang lưu...' : savedFlash ? 'Đã lưu' : isDirty ? 'Lưu thay đổi' : 'Đã lưu'}
          </button>
        </div>
      </div>

      {/* Form fields */}
      <div className="space-y-3">
        <label className="block space-y-1">
          <span
            className="text-[11.5px] font-semibold"
            style={{ color: 'var(--text-muted)' }}
          >
            Tiêu đề ngắn của chặng (tùy chọn)
          </span>
          <input
            type="text"
            value={title}
            placeholder="VD: Đức tin vững bền"
            onChange={(e) => {
              setSavedFlash(false);
              setTitle(e.target.value);
            }}
            className="w-full px-3 py-2 rounded-xl border text-[13px] outline-none"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </label>

        <label className="block space-y-1">
          <span
            className="text-[11.5px] font-semibold"
            style={{ color: 'var(--text-muted)' }}
          >
            Lời mô tả mở đầu (tùy chọn)
          </span>
          <textarea
            rows={3}
            value={summary}
            placeholder="Nhập 1–2 câu giới thiệu chặng..."
            onChange={(e) => {
              setSavedFlash(false);
              setSummary(e.target.value);
            }}
            className="w-full px-3 py-2 rounded-xl border text-[13px] outline-none resize-y"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </label>

        <label className="block space-y-1">
          <span
            className="text-[11.5px] font-semibold"
            style={{ color: 'var(--text-muted)' }}
          >
            Câu Kinh Thánh neo (tùy chọn)
          </span>
          <input
            type="text"
            value={verse}
            placeholder="VD: Giăng 3:16"
            onChange={(e) => {
              setSavedFlash(false);
              setVerse(e.target.value);
            }}
            className="w-full px-3 py-2 rounded-xl border text-[13px] outline-none"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </label>

        {/* Stage start / end dates */}
        <div
          className="pt-2 border-t grid grid-cols-1 sm:grid-cols-2 gap-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <label className="block space-y-1">
            <span
              className="text-[11.5px] font-semibold"
              style={{ color: 'var(--text-muted)' }}
            >
              Ngày bắt đầu chặng
            </span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setSavedFlash(false);
                setStartDate(e.target.value);
              }}
              className="w-full px-3 py-2 rounded-xl border text-[13px] outline-none"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </label>
          <label className="block space-y-1">
            <span
              className="text-[11.5px] font-semibold"
              style={{ color: 'var(--text-muted)' }}
            >
              Ngày kết thúc chặng
            </span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setSavedFlash(false);
                setEndDate(e.target.value);
              }}
              className="w-full px-3 py-2 rounded-xl border text-[13px] outline-none"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </label>
          <p
            className="sm:col-span-2 text-[11.5px] leading-relaxed"
            style={{ color: 'var(--text-subtle)' }}
          >
            Sau ngày kết thúc, các bài trong chặng chuyển sang chế độ <strong>chỉ xem lại</strong> (không điền/sửa câu trả lời) và học viên tự động được chuyển sang chặng tiếp theo.
          </p>
        </div>
      </div>

      {/* Live preview matching Roadmap card */}
      <div
        className="rounded-2xl border border-dashed p-4 space-y-2"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <p
          className="font-mono-ref text-[10px] font-semibold uppercase tracking-[0.14em]"
          style={{ color: 'var(--text-subtle)' }}
        >
          Xem trước trực tiếp trên Lộ trình
        </p>
        <div
          className="rounded-2xl px-4 py-3 border"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
            boxShadow: '0 3px 0 var(--border-subtle)',
          }}
        >
          {previewTitle && (
            <p
              className="font-mono-ref text-[10px] font-bold tracking-[0.14em] uppercase"
              style={{ color: 'var(--accent)' }}
            >
              {previewTitle}
            </p>
          )}
          {previewSummary && (
            <p
              className={`${previewTitle ? 'mt-1.5' : ''} text-[12.5px] leading-relaxed`}
              style={{ color: 'var(--text-primary)' }}
            >
              {previewSummary}
            </p>
          )}
          {previewVerse && (
            <p
              className={`${previewTitle || previewSummary ? 'mt-1' : ''} font-serif-bible text-[11.5px] italic leading-snug`}
              style={{ color: 'var(--text-muted)' }}
            >
              {previewVerse}
            </p>
          )}
          {!previewTitle && !previewSummary && !previewVerse && (
            <p className="text-[11.5px] italic" style={{ color: 'var(--text-subtle)' }}>
              Thẻ đang trống (sẽ ẩn với học viên cho tới khi nhập nội dung).
            </p>
          )}
        </div>
      </div>

      {saveError && (
        <p
          className="text-[12px] px-3 py-2 rounded-xl border"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
            color: 'var(--accent)',
          }}
        >
          {saveError}
        </p>
      )}

      {/* Clear card action */}
      <div className="pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        {confirmingClear ? (
          <div
            className="rounded-2xl border p-3 flex flex-wrap items-center justify-between gap-2.5"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
            }}
          >
            <p className="text-[12px]" style={{ color: 'var(--text-primary)' }}>
              Xóa trắng nội dung Card mở đầu Chặng {stage}?
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmingClear(false)}
                className="text-[11.5px] font-medium px-3 py-1 rounded-full border cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setTitle('');
                  setSummary('');
                  setVerse('');
                  void handleSave({ title: '', summary: '', verse: '' });
                }}
                className="tactile-btn text-[11.5px] font-semibold px-3 py-1 rounded-full cursor-pointer"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={saving}
            onClick={() => setConfirmingClear(true)}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium cursor-pointer hover:opacity-75 disabled:opacity-50"
            style={{ color: 'var(--text-subtle)' }}
          >
            <Trash2 size={13} />
            Xóa trắng thẻ mở đầu
          </button>
        )}
      </div>
    </div>
  );
}
