interface BrandMarkProps {
  size?: number;
  className?: string;
}

export function BrandMark({ size = 24, className = '' }: BrandMarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {/* Trang sách trái uốn nhẹ thành nửa trái tim */}
      <path
        d="M 16 12.2 C 14.2 8.2 7.5 7.8 5.2 12.2 C 3.4 15.8 5.5 21.2 16 26.8"
        stroke="var(--logo-stroke)"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Trang sách phải đối xứng */}
      <path
        d="M 16 12.2 C 17.8 8.2 24.5 7.8 26.8 12.2 C 28.6 15.8 26.5 21.2 16 26.8"
        stroke="var(--logo-stroke)"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Nếp gáy sách ở giữa */}
      <line
        x1="16"
        y1="12.2"
        x2="16"
        y2="26.5"
        stroke="var(--logo-stroke)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Chấm tròn bình minh ấm áp tại nếp giữa */}
      <circle cx="16" cy="7.4" r="2.2" fill="var(--logo-thread)" />
    </svg>
  );
}

const SIZE_MAP = {
  sm: { mark: 24, wordmark: 17, sub: 8, gap: 'gap-2', mt: 'mt-0.5' },
  md: { mark: 30, wordmark: 21, sub: 9, gap: 'gap-2.5', mt: 'mt-0.5' },
  lg: { mark: 40, wordmark: 28, sub: 10.5, gap: 'gap-3', mt: 'mt-1' },
} as const;

interface BrandLogoProps {
  size?: keyof typeof SIZE_MAP;
  showSubtitle?: boolean;
  className?: string;
}

export function BrandLogo({
  size = 'sm',
  showSubtitle = true,
  className = '',
}: BrandLogoProps) {
  const s = SIZE_MAP[size];
  return (
    <span className={`inline-flex items-center ${s.gap} select-none ${className}`}>
      <BrandMark size={s.mark} />
      <span className="flex flex-col leading-none text-left">
        <span
          className="font-serif-bible tracking-tight"
          style={{ fontSize: `${s.wordmark}px`, color: 'var(--text-primary)' }}
        >
          <strong className="font-semibold">Bible</strong>
          <span className="italic font-normal">Awake</span>
        </span>
        {showSubtitle && (
          <span
            className={`font-medium uppercase ${s.mt}`}
            style={{
              fontSize: `${s.sub}px`,
              letterSpacing: '0.16em',
              color: 'var(--text-muted)',
            }}
          >
            Tân Phú
          </span>
        )}
      </span>
    </span>
  );
}
