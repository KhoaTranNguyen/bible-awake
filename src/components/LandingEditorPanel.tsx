import { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, Eye, EyeOff, LogIn, Play, RotateCcw, Save, Sparkles } from 'lucide-react';
import { PilgrimAvatar } from './PilgrimAvatar';
import { BrandLogo } from './BrandLogo';
import { awsApi, isAwsApiConfigured } from '../lib/apiClient';
import {
  DEFAULT_LANDING_CONFIG,
  mergeLandingConfig,
  type LandingConfig,
} from '../lib/landingConfig';
import type { OutfitId } from '../types';

const CACHE_KEY = 'bible-awake-landing-config-v1';

const OUTFITS: Array<{ id: OutfitId; label: string; color: string }> = [
  { id: 'bronze', label: 'Nâu đồng', color: '#7C5C38' },
  { id: 'sage', label: 'Xanh sage', color: '#5E7A61' },
  { id: 'indigo', label: 'Xanh chàm', color: '#3F536E' },
  { id: 'linen', label: 'Be ấm', color: '#A98B66' },
];

type EditorTab = 'hero' | 'steps' | 'theme';

export function LandingEditorPanel() {
  const [draft, setDraft] = useState<LandingConfig>(() => {
    try {
      const saved = localStorage.getItem(CACHE_KEY);
      if (saved) return mergeLandingConfig(JSON.parse(saved));
    } catch {
      // ignore invalid cache
    }
    return DEFAULT_LANDING_CONFIG;
  });
  const [tab, setTab] = useState<EditorTab>('hero');
  const [guestPreview, setGuestPreview] = useState(false);
  const [loadingRemote, setLoadingRemote] = useState(isAwsApiConfigured);
  const [saving, setSaving] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [updatedMeta, setUpdatedMeta] = useState<string | null>(null);

  useEffect(() => {
    if (!isAwsApiConfigured) return;
    let cancelled = false;
    awsApi
      .getLandingConfig()
      .then((res) => {
        if (cancelled) return;
        if (res.config) {
          const merged = mergeLandingConfig(res.config);
          setDraft(merged);
          try {
            localStorage.setItem(CACHE_KEY, JSON.stringify(merged));
          } catch {
            // ignore
          }
        }
        if (res.updatedAt) {
          const when = new Date(res.updatedAt).toLocaleString('vi-VN');
          setUpdatedMeta(`Cập nhật lần cuối: ${when}${res.updatedBy ? ` · ${res.updatedBy}` : ''}`);
        }
      })
      .catch(() => {
        // Keep local/default draft
      })
      .finally(() => {
        if (!cancelled) setLoadingRemote(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const flashNotice = (kind: 'ok' | 'err', text: string) => {
    setNotice({ kind, text });
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3200);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(draft));
      } catch {
        // ignore
      }
      if (isAwsApiConfigured) {
        const res = await awsApi.saveLandingConfig(draft);
        const when = new Date(res.updatedAt).toLocaleString('vi-VN');
        setUpdatedMeta(`Cập nhật lần cuối: ${when}${res.updatedBy ? ` · ${res.updatedBy}` : ''}`);
        flashNotice('ok', 'Đã lưu & xuất bản Trang chủ lên AWS DynamoDB.');
      } else {
        flashNotice('ok', 'Đã lưu tạm ở local (chưa cấu hình API AWS).');
      }
    } catch (e) {
      flashNotice('err', e instanceof Error ? e.message : 'Không thể lưu Trang chủ.');
    } finally {
      setSaving(false);
    }
  };

  const updateStep = (idx: 0 | 1 | 2, patch: Partial<LandingConfig['steps'][number]>) => {
    setDraft((prev) => {
      const nextSteps = [...prev.steps] as LandingConfig['steps'];
      nextSteps[idx] = { ...nextSteps[idx], ...patch };
      return { ...prev, steps: nextSteps };
    });
  };

  const stepIcons = [BookOpen, Sparkles, Play] as const;

  return (
    <section className="space-y-4">
      {/* Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="min-w-0">
          <p
            className="font-mono-ref text-[10px] font-bold uppercase tracking-[0.14em]"
            style={{ color: 'var(--accent)' }}
          >
            Trình soạn trực tiếp · Trang chủ (/)
          </p>
          <p className="text-[12px] mt-0.5 truncate" style={{ color: 'var(--text-subtle)' }}>
            {loadingRemote
              ? 'Đang tải cấu hình từ DynamoDB...'
              : updatedMeta || 'Đang dùng nội dung mặc định — bấm Lưu & xuất bản để áp dụng cho mọi học viên.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setGuestPreview((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-full border cursor-pointer hover:opacity-80"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            {guestPreview ? <Eye size={13} /> : <EyeOff size={13} />}
            {guestPreview ? 'Mở bảng sửa' : 'Xem như khách'}
          </button>
          <button
            type="button"
            onClick={() => setConfirmingReset(true)}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-full border cursor-pointer hover:opacity-80"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            <RotateCcw size={13} />
            Khôi phục gốc
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-4 py-1.5 rounded-full cursor-pointer hover:opacity-90 disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <Save size={13} />
            {saving ? 'Đang lưu...' : 'Lưu & xuất bản'}
          </button>
        </div>
      </div>

      {confirmingReset && (
        <div
          className="rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-2.5"
          style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--accent)' }}
        >
          <p className="text-[12.5px] font-medium" style={{ color: 'var(--text-primary)' }}>
            Chắc chắn khôi phục toàn bộ nội dung Trang chủ về mặc định?
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmingReset(false)}
              className="text-[12px] font-medium px-3 py-1.5 rounded-full border cursor-pointer hover:opacity-80"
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
              onClick={() => {
                setDraft(DEFAULT_LANDING_CONFIG);
                setConfirmingReset(false);
                flashNotice('ok', 'Đã khôi phục nội dung nháp. Bấm “Lưu & xuất bản” để áp dụng.');
              }}
              className="text-[12px] font-semibold px-3.5 py-1.5 rounded-full cursor-pointer hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              Chắc chắn khôi phục
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div
          className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3.5 py-2 rounded-xl border"
          style={{
            backgroundColor: notice.kind === 'ok' ? 'rgba(74, 99, 77, 0.12)' : 'var(--accent-soft)',
            borderColor: notice.kind === 'ok' ? 'var(--sage)' : 'var(--accent)',
            color: notice.kind === 'ok' ? 'var(--sage)' : 'var(--accent)',
          }}
        >
          {notice.kind === 'ok' && <Check size={13} />}
          {notice.text}
        </div>
      )}

      {/* 2-pane studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Live Preview */}
        <div
          className={`${guestPreview ? 'lg:col-span-12' : 'lg:col-span-8'} rounded-3xl border overflow-hidden`}
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div
            className="h-12 px-5 flex items-center justify-between border-b"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <BrandLogo size="sm" />
            <span
              className="font-mono-ref text-[10px] px-2 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--bg-panel)', color: 'var(--text-subtle)' }}
            >
              / (public preview)
            </span>
          </div>

          <div className="px-6 py-9 flex flex-col items-center text-center">
            {draft.bubbleText.trim() && (
              <button
                type="button"
                onClick={() => !guestPreview && setTab('hero')}
                className={`px-3.5 py-1.5 rounded-2xl border text-[12px] font-medium mb-2 ${
                  guestPreview ? '' : 'cursor-pointer hover:ring-2 hover:ring-[var(--accent)]/40'
                }`}
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                  boxShadow: 'var(--shadow-card)',
                }}
              >
                {draft.bubbleText}
              </button>
            )}

            <button
              type="button"
              onClick={() => !guestPreview && setTab('theme')}
              className={`p-1 rounded-2xl mb-3 ${
                guestPreview ? '' : 'cursor-pointer hover:ring-2 hover:ring-[var(--accent)]/40'
              }`}
              title={guestPreview ? undefined : 'Bấm để đổi màu áo nhân vật'}
            >
              <PilgrimAvatar outfit={draft.outfit} size={108} />
            </button>

            {draft.eyebrow.trim() && (
              <p
                onClick={() => !guestPreview && setTab('hero')}
                className={`font-mono-ref text-[10.5px] uppercase tracking-[0.2em] mb-2.5 px-2 rounded-lg ${
                  guestPreview ? '' : 'cursor-pointer hover:ring-2 hover:ring-[var(--accent)]/40'
                }`}
                style={{ color: 'var(--accent)' }}
              >
                {draft.eyebrow}
              </p>
            )}

            <h2
              onClick={() => !guestPreview && setTab('hero')}
              className={`font-serif-bible text-3xl sm:text-4xl font-semibold leading-[1.15] tracking-tight max-w-xl mb-3 px-2 rounded-lg ${
                guestPreview ? '' : 'cursor-pointer hover:ring-2 hover:ring-[var(--accent)]/40'
              }`}
              style={{ color: 'var(--text-primary)' }}
            >
              {draft.headline}
            </h2>

            <p
              onClick={() => !guestPreview && setTab('hero')}
              className={`text-[14.5px] leading-relaxed max-w-lg mb-7 px-2 rounded-lg ${
                guestPreview ? '' : 'cursor-pointer hover:ring-2 hover:ring-[var(--accent)]/40'
              }`}
              style={{ color: 'var(--text-muted)' }}
            >
              {draft.subhead}
            </p>

            <span className="tactile-btn inline-flex items-center gap-2 px-6 py-3 rounded-full text-[14px] font-semibold mb-10">
              <LogIn size={16} strokeWidth={2.2} />
              {draft.ctaLabel}
            </span>

            {draft.showSteps && (
              <div
                onClick={() => !guestPreview && setTab('steps')}
                className={`w-full grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-left rounded-2xl p-1 ${
                  guestPreview ? '' : 'cursor-pointer hover:ring-2 hover:ring-[var(--accent)]/35'
                }`}
              >
                {draft.steps.map((item, idx) => {
                  const Icon = stepIcons[idx] ?? BookOpen;
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl border p-4 space-y-1.5"
                      style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-7 h-7 rounded-lg flex items-center justify-center"
                          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                        >
                          <Icon size={14} />
                        </span>
                        <span
                          className="font-mono-ref text-[10px] uppercase tracking-[0.14em]"
                          style={{ color: 'var(--text-subtle)' }}
                        >
                          {item.step}
                        </span>
                      </div>
                      <h3
                        className="font-serif-bible text-[16px] font-semibold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {item.title}
                      </h3>
                      <p className="text-[12px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                        {item.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Controls */}
        {!guestPreview && (
          <aside
            className="lg:col-span-4 rounded-2xl border p-4 space-y-4 lg:sticky lg:top-20"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex gap-1.5 border-b pb-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              {(
                [
                  { id: 'hero', label: 'Hero' },
                  { id: 'steps', label: '3 Bước' },
                  { id: 'theme', label: 'Nhân vật & hiển thị' },
                ] as const
              ).map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className="text-[11.5px] font-semibold px-3 py-1.5 rounded-full border cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg-panel)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      color: active ? 'var(--accent-ink)' : 'var(--text-muted)',
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {tab === 'hero' && (
              <div className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                    Câu chào trên đầu Bé Lữ Khách
                  </span>
                  <input
                    type="text"
                    value={draft.bubbleText}
                    onChange={(e) => setDraft((d) => ({ ...d, bubbleText: e.target.value }))}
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
                    Dòng eyebrow nhỏ
                  </span>
                  <input
                    type="text"
                    value={draft.eyebrow}
                    onChange={(e) => setDraft((d) => ({ ...d, eyebrow: e.target.value }))}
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
                    Tiêu đề chính (H1)
                  </span>
                  <textarea
                    rows={2}
                    value={draft.headline}
                    onChange={(e) => setDraft((d) => ({ ...d, headline: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border text-[13px] outline-none resize-y"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                    Mô tả ngắn
                  </span>
                  <textarea
                    rows={3}
                    value={draft.subhead}
                    onChange={(e) => setDraft((d) => ({ ...d, subhead: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border text-[13px] outline-none resize-y"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                    Nhãn nút đăng nhập
                  </span>
                  <input
                    type="text"
                    value={draft.ctaLabel}
                    onChange={(e) => setDraft((d) => ({ ...d, ctaLabel: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border text-[13px] outline-none"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>
              </div>
            )}

            {tab === 'steps' && (
              <div className="space-y-3">
                {([0, 1, 2] as const).map((idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border space-y-2"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
                  >
                    <input
                      type="text"
                      value={draft.steps[idx].step}
                      onChange={(e) => updateStep(idx, { step: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border font-mono-ref text-[11px] font-semibold uppercase outline-none"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--accent)',
                      }}
                    />
                    <input
                      type="text"
                      value={draft.steps[idx].title}
                      onChange={(e) => updateStep(idx, { title: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border text-[13px] font-semibold outline-none"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                    <textarea
                      rows={2}
                      value={draft.steps[idx].desc}
                      onChange={(e) => updateStep(idx, { desc: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border text-[12px] outline-none resize-y"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>
                ))}
              </div>
            )}

            {tab === 'theme' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                    Màu áo Bé Lữ Khách trên Trang chủ
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {OUTFITS.map((o) => {
                      const active = draft.outfit === o.id;
                      return (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => setDraft((d) => ({ ...d, outfit: o.id }))}
                          className="text-[11.5px] font-semibold px-3 py-1.5 rounded-full border cursor-pointer transition-all"
                          style={{
                            backgroundColor: active ? o.color : 'var(--bg-panel)',
                            borderColor: active ? o.color : 'var(--border-subtle)',
                            color: active ? '#FAF9F6' : 'var(--text-primary)',
                          }}
                        >
                          {o.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label
                  className="flex items-center justify-between gap-2 pt-3 border-t text-[12.5px] cursor-pointer"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  <span>Hiển thị 3 thẻ giới thiệu bước học</span>
                  <input
                    type="checkbox"
                    checked={draft.showSteps}
                    onChange={(e) => setDraft((d) => ({ ...d, showSteps: e.target.checked }))}
                    className="w-4 h-4 accent-[#7C5C38]"
                  />
                </label>

                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-subtle)' }}>
                  Thay đổi được lưu trực tiếp lên DynamoDB (<code>GET /api/site/landing</code> +{' '}
                  <code>PUT /api/admin/site/landing</code>) nên khách chưa đăng nhập sẽ thấy ngay sau khi bạn bấm{' '}
                  <strong>Lưu &amp; xuất bản</strong>.
                </p>
              </div>
            )}
          </aside>
        )}
      </div>
    </section>
  );
}
