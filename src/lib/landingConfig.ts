import type { OutfitId } from '../types';

export interface LandingStepConfig {
  step: string;
  title: string;
  desc: string;
}

export interface LandingConfig {
  bubbleText: string;
  outfit: OutfitId;
  eyebrow: string;
  headline: string;
  subhead: string;
  ctaLabel: string;
  showSteps: boolean;
  steps: [LandingStepConfig, LandingStepConfig, LandingStepConfig];
}

export const DEFAULT_LANDING_CONFIG: LandingConfig = {
  bubbleText: 'Sẵn sàng cho hành trình mới nhé! ✨',
  outfit: 'bronze',
  eyebrow: 'Đánh thức tình yêu với Lời Chúa',
  headline: 'Học Kinh Thánh mỗi ngày, nhẹ nhàng và sâu sắc.',
  subhead:
    'Đi theo lộ trình 78 bài liên hoàn: đọc song ngữ Việt–Anh, trả lời thẻ câu hỏi quan sát, và xem video kèm phụ đề chạy từng chữ.',
  ctaLabel: 'Đăng nhập với Google',
  showSteps: true,
  steps: [
    {
      step: 'Bước 1',
      title: 'Đọc song ngữ',
      desc: 'Văn bản Kinh Thánh Việt 1934 & Anh NET rõ nét, đánh dấu và trích dẫn trực tiếp.',
    },
    {
      step: 'Bước 2',
      title: 'Thẻ Quan sát',
      desc: 'Câu hỏi trắc nghiệm, điền từ khóa & suy ngẫm theo phương pháp quy nạp (IBS).',
    },
    {
      step: 'Bước 3',
      title: 'Video & phụ đề CC',
      desc: 'Video giảng giải gắn phụ đề tiếng Việt chạy mượt theo từng dòng, nối lại mỗi 3 bài.',
    },
  ],
};

const VALID_OUTFITS = new Set<OutfitId>(['bronze', 'sage', 'indigo', 'linen']);

export function mergeLandingConfig(raw: unknown): LandingConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_LANDING_CONFIG;
  const src = raw as Partial<LandingConfig>;
  const outfit =
    src.outfit && VALID_OUTFITS.has(src.outfit) ? src.outfit : DEFAULT_LANDING_CONFIG.outfit;
  const rawSteps = Array.isArray(src.steps) ? src.steps : [];
  const steps: [LandingStepConfig, LandingStepConfig, LandingStepConfig] = [0, 1, 2].map((i) => {
    const fallback = DEFAULT_LANDING_CONFIG.steps[i];
    const s = rawSteps[i];
    if (!s || typeof s !== 'object') return fallback;
    return {
      step: typeof s.step === 'string' && s.step.trim() ? s.step : fallback.step,
      title: typeof s.title === 'string' ? s.title : fallback.title,
      desc: typeof s.desc === 'string' ? s.desc : fallback.desc,
    };
  }) as [LandingStepConfig, LandingStepConfig, LandingStepConfig];

  return {
    bubbleText: typeof src.bubbleText === 'string' ? src.bubbleText : DEFAULT_LANDING_CONFIG.bubbleText,
    outfit,
    eyebrow: typeof src.eyebrow === 'string' ? src.eyebrow : DEFAULT_LANDING_CONFIG.eyebrow,
    headline: typeof src.headline === 'string' ? src.headline : DEFAULT_LANDING_CONFIG.headline,
    subhead: typeof src.subhead === 'string' ? src.subhead : DEFAULT_LANDING_CONFIG.subhead,
    ctaLabel: typeof src.ctaLabel === 'string' && src.ctaLabel.trim() ? src.ctaLabel : DEFAULT_LANDING_CONFIG.ctaLabel,
    showSteps: typeof src.showSteps === 'boolean' ? src.showSteps : DEFAULT_LANDING_CONFIG.showSteps,
    steps,
  };
}

export function formatSiteTitle(eyebrow?: string | null): string {
  const clean = eyebrow?.trim();
  return clean ? `BibleAwake Tân Phú — ${clean}` : 'BibleAwake Tân Phú';
}
