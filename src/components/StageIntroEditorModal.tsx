import { useState } from 'react';
import { X } from 'lucide-react';
import { useAdminStore } from '../store/useAdminStore';
import { useAuth } from '../context/AuthContext';
import { useTeamStore } from '../store/useTeamStore';
import { isAwsConfigured } from '../lib/awsAuth';
import { awsApi, isAwsApiConfigured } from '../lib/apiClient';

interface StageIntroEditorModalProps {
  stage: number;
  defaultTitle: string;
  defaultSummary: string;
  lessonCount: number;
  defaultVerse?: string;
  onClose: () => void;
}

export function StageIntroEditorModal({
  stage,
  defaultTitle,
  defaultSummary,
  defaultVerse = '',
  onClose,
}: StageIntroEditorModalProps) {
  const savedIntro = useAdminStore((s) => s.stageIntroOverrides[stage]);
  const updateStageIntro = useAdminStore((s) => s.updateStageIntro);
  const auth = useAuth();
  const teamMembers = useTeamStore((s) => s.members);
  const meMember = auth.email
    ? teamMembers.find((m) => m.email.toLowerCase() === auth.email!.toLowerCase())
    : undefined;
  const canEditDates =
    auth.role === 'admin' || Boolean(meMember?.permissions?.canEditInfoAndSchedule);

  // Local draft buffer so closing via X / backdrop discards unsaved edits (keeps local & DynamoDB in sync)
  const [title, setTitle] = useState(
    savedIntro?.title !== undefined ? savedIntro.title : defaultTitle,
  );
  const [summary, setSummary] = useState(
    savedIntro?.summary !== undefined ? savedIntro.summary : defaultSummary,
  );
  const [verse, setVerse] = useState(
    savedIntro?.verse !== undefined ? savedIntro.verse : defaultVerse,
  );
  const [startDate, setStartDate] = useState(savedIntro?.startDate ?? '');
  const [endDate, setEndDate] = useState(savedIntro?.endDate ?? '');
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const previewTitle = title.trim();
  const previewSummary = summary.trim();
  const previewVerse = verse.trim();

  const handleSave = async (
    next: { title: string; summary: string; verse: string; startDate?: string; endDate?: string },
    closeAfter: boolean,
  ) => {
    setSaveError(null);
    const stageIntroPayload: {
      title: string;
      summary: string;
      verse: string;
      startDate?: string;
      endDate?: string;
    } = {
      title: next.title,
      summary: next.summary,
      verse: next.verse,
    };
    if (canEditDates) {
      stageIntroPayload.startDate = next.startDate ?? '';
      stageIntroPayload.endDate = next.endDate ?? '';
    }
    if (isAwsConfigured && isAwsApiConfigured) {
      setSaving(true);
      try {
        await awsApi.saveStage(stage, {
          stageIntro: stageIntroPayload,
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
    updateStageIntro(stage, stageIntroPayload);
    if (closeAfter) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Chỉnh sửa Card mở đầu Chặng ${stage}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[540px] max-h-[90vh] overflow-y-auto rounded-3xl border p-6 space-y-4"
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
              Card mở đầu trên Roadmap
            </p>
            <h2
              className="font-serif-bible text-xl font-semibold mt-0.5"
              style={{ color: 'var(--text-primary)' }}
            >
              Chặng {stage}
            </h2>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Đóng trình soạn Card mở đầu"
            className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer hover:opacity-75 disabled:opacity-50"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <X size={15} strokeWidth={2.2} />
          </button>
        </div>

        {/* Live preview matching Roadmap card */}
        <div
          className="rounded-2xl px-4 py-3 border"
          style={{
            backgroundColor: 'var(--bg-canvas)',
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
              className={`${previewTitle ? 'mt-1.5' : ''} text-[12px] leading-relaxed`}
              style={{ color: 'var(--text-primary)' }}
            >
              {previewSummary}
            </p>
          )}
          {previewVerse && (
            <p
              className={`${previewTitle || previewSummary ? 'mt-1' : ''} font-serif-bible text-[11px] italic leading-snug`}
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
              onChange={(e) => setTitle(e.target.value)}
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
              onChange={(e) => setSummary(e.target.value)}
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
              onChange={(e) => setVerse(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border text-[13px] outline-none"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </label>

          {canEditDates && (
            <div
              className="pt-2 border-t space-y-2"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-[11.5px] font-semibold"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Thời gian mở &amp; kết thúc Chặng {stage}
                </span>
                {(startDate || endDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setStartDate('');
                      setEndDate('');
                    }}
                    className="text-[11px] font-medium hover:underline cursor-pointer"
                    style={{ color: 'var(--accent)' }}
                  >
                    Xóa ngày
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                    Ngày bắt đầu
                  </span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border text-[12.5px] outline-none"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                    Ngày kết thúc
                  </span>
                  <input
                    type="date"
                    value={endDate}
                    min={startDate || undefined}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border text-[12.5px] outline-none"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>
              </div>
            </div>
          )}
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

        <div
          className="pt-2 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {confirmingClear ? (
            <div
              className="rounded-2xl border p-3 flex flex-wrap items-center justify-between gap-2.5"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent)',
              }}
            >
              <p
                className="text-[12px] font-medium"
                style={{ color: 'var(--text-primary)' }}
              >
                Chắc chắn xóa trống cả 3 trường của Chặng {stage}?
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setConfirmingClear(false)}
                  className="text-[12px] font-medium px-3 py-1.5 rounded-full border cursor-pointer hover:opacity-80 disabled:opacity-50"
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
                  onClick={async () => {
                    const cleared = { title: '', summary: '', verse: '', startDate, endDate };
                    setTitle('');
                    setSummary('');
                    setVerse('');
                    await handleSave(cleared, false);
                    setConfirmingClear(false);
                  }}
                  className="text-[12px] font-semibold px-3.5 py-1.5 rounded-full cursor-pointer hover:opacity-90 disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: '#FAF9F6',
                  }}
                >
                  {saving ? 'Đang xóa...' : 'Chắc chắn xóa'}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmingClear(true)}
                className="text-[12px] font-medium px-3 py-1.5 rounded-full border cursor-pointer hover:opacity-80 disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                Xóa nội dung
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave({ title, summary, verse, startDate, endDate }, true)}
                className="text-[12.5px] font-semibold px-4 py-1.5 rounded-full cursor-pointer hover:opacity-90 disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: '#FAF9F6',
                }}
              >
                {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
