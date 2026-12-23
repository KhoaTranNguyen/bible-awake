import type { OutfitId } from '../types';

export const OUTFIT_PALETTES: Record<
  OutfitId,
  { name: string; cloak: string; scarf: string; trim: string; book: string }
> = {
  sage: { name: 'Xanh sage', cloak: '#5E7A61', scarf: '#7C5C38', trim: '#D9CFC1', book: '#7C5C38' },
  bronze: { name: 'Nâu đồng', cloak: '#7C5C38', scarf: '#5E7A61', trim: '#EFE8DE', book: '#4A6274' },
  indigo: { name: 'Xanh chàm', cloak: '#4A6274', scarf: '#C9A46B', trim: '#E8E3D9', book: '#7C5C38' },
  linen: { name: 'Be ấm', cloak: '#C4B199', scarf: '#5E7A61', trim: '#7C5C38', book: '#5E7A61' },
};

interface PilgrimAvatarProps {
  outfit: OutfitId;
  size?: number;
  className?: string;
  walking?: boolean;
  jumping?: boolean;
  showShadow?: boolean;
  compact?: boolean;
}

export function PilgrimAvatar({
  outfit,
  size = 112,
  className = '',
  walking = false,
  jumping = false,
  showShadow = true,
  compact = false,
}: PilgrimAvatarProps) {
  const o = OUTFIT_PALETTES[outfit] ?? OUTFIT_PALETTES.sage;
  const viewBox = compact ? '22 10 56 54' : '0 0 100 105';
  const height = compact ? size : Math.round(size * 1.05);

  return (
    <svg
      width={size}
      height={height}
      viewBox={viewBox}
      className={`${walking ? 'is-walking' : ''} ${jumping ? 'is-jumping' : ''} ${className}`}
      role="img"
      aria-label="Nhân vật Bé Lữ Khách"
    >
      <g className={compact ? '' : 'pilgrim-body'}>
        {showShadow && !compact && (
          <ellipse cx="50" cy="91" rx="22" ry="5.5" fill="rgba(31,30,26,0.12)" />
        )}

        {!compact && (
          <>
            <g className="pilgrim-leg-l">
              <rect x="39" y="75" width="9" height="14" rx="4.5" fill="#4A3B2C" />
              <ellipse cx="42" cy="89" rx="6" ry="3.5" fill="#2E261E" />
            </g>
            <g className="pilgrim-leg-r">
              <rect x="52" y="75" width="9" height="14" rx="4.5" fill="#4A3B2C" />
              <ellipse cx="57" cy="89" rx="6" ry="3.5" fill="#2E261E" />
            </g>

            <g className="pilgrim-arm-wave">
              <rect x="20" y="54" width="14" height="8" rx="4" fill={o.cloak} />
              <circle cx="19" cy="58" r="5" fill="#F2D0B1" stroke="#3B2F23" strokeWidth="1.2" />
            </g>

            <path
              d="M 30 52 C 30 44, 70 44, 70 52 L 73 76 C 73 80, 68 82, 50 82 C 32 82, 27 80, 27 76 Z"
              fill={o.cloak}
              stroke="#2E261E"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </>
        )}

        <path
          d="M 31 48 Q 50 56 69 48 L 69 55 Q 50 63 31 55 Z"
          fill={o.scarf}
          stroke="#2E261E"
          strokeWidth="1.4"
        />
        {!compact && (
          <>
            <rect x="55" y="54" width="7" height="14" rx="3" fill={o.scarf} stroke="#2E261E" strokeWidth="1.3" />
            <g transform="translate(62, 56) rotate(-8)">
              <rect x="0" y="0" width="16" height="20" rx="3" fill={o.book} stroke="#2E261E" strokeWidth="1.5" />
              <rect x="2" y="2" width="11" height="16" rx="1.5" fill={o.trim} opacity="0.28" />
              <line x1="8" y1="6" x2="8" y2="14" stroke="#FAF9F6" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="5.5" y1="9" x2="10.5" y2="9" stroke="#FAF9F6" strokeWidth="1.8" strokeLinecap="round" />
            </g>
            <circle className="pilgrim-glow" cx="73" cy="66" r="10" fill="#E8C27A" opacity="0.45" />
          </>
        )}

        <circle cx="50" cy="34" r="21" fill="#F2D0B1" stroke="#2E261E" strokeWidth="1.8" />
        <path
          d="M 29 33 C 28 15, 72 13, 71 33 C 68 23, 56 20, 48 22 C 39 19, 32 24, 29 33 Z"
          fill="#3E3228"
          stroke="#2E261E"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M 45 14 Q 51 6 56 14" fill="none" stroke="#3E3228" strokeWidth="3.2" strokeLinecap="round" />

        <g className="pilgrim-eyes">
          <ellipse cx="42" cy="35" rx="3.8" ry="4.4" fill="#1F1E1A" />
          <circle cx="43.2" cy="33.5" r="1.4" fill="#FFFFFF" />
          <ellipse cx="58" cy="35" rx="3.8" ry="4.4" fill="#1F1E1A" />
          <circle cx="59.2" cy="33.5" r="1.4" fill="#FFFFFF" />
        </g>

        <ellipse cx="36.5" cy="40" rx="3.2" ry="1.8" fill="#D98A6C" opacity="0.55" />
        <ellipse cx="63.5" cy="40" rx="3.2" ry="1.8" fill="#D98A6C" opacity="0.55" />
        <path d="M 44 42 Q 50 48.5 56 42" fill="none" stroke="#2E261E" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}
