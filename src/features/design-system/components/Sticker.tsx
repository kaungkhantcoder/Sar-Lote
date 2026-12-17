import { motion, useReducedMotion } from 'framer-motion';
import type { StickerKind } from '../../../lib/schemas.ts';

export interface StickerProps {
  kind: StickerKind;
  label?: string;
  rotation?: number;
  selected?: boolean;
  onSelect?: (kind: StickerKind) => void;
  className?: string;
}

const STICKER_LABELS: Record<StickerKind, string> = {
  coffee: 'Matcha Latte',
  notebook: 'Study Book',
  plant: 'Desk Sprout',
  star: 'Pixel Star',
  cat: 'Focus Cat',
  cassette: 'Lo-Fi Tape',
};

function StickerArtwork({ kind }: { kind: StickerKind }) {
  switch (kind) {
    case 'coffee':
      return (
        <svg viewBox="0 0 64 64" className="h-12 w-12" aria-hidden="true">
          <path d="M22 14c0-3 3-4 3-7M31 14c0-3 3-4 3-7M40 14c0-3 3-4 3-7" stroke="#64748B" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <path d="M16 24h28v17a14 14 0 0 1-28 0V24Z" fill="#A7F3D0" stroke="#1E293B" strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M44 27h5a5 5 0 0 1 0 10h-5" fill="none" stroke="#1E293B" strokeWidth="2.6" strokeLinecap="round" />
          <ellipse cx="30" cy="24" rx="14" ry="4" fill="#ECFDF5" stroke="#1E293B" strokeWidth="2.4" />
          <path d="M26 35c1.5 1.8 6.5 1.8 8 0" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <circle cx="24" cy="31.5" r="1.4" fill="#1E293B" />
          <circle cx="36" cy="31.5" r="1.4" fill="#1E293B" />
        </svg>
      );
    case 'notebook':
      return (
        <svg viewBox="0 0 64 64" className="h-12 w-12" aria-hidden="true">
          <rect x="14" y="10" width="36" height="44" rx="6" fill="#FBCFE8" stroke="#1E293B" strokeWidth="2.6" />
          <rect x="20" y="10" width="4" height="44" fill="#F472B6" stroke="#1E293B" strokeWidth="2" />
          <rect x="29" y="20" width="14" height="8" rx="2" fill="#FFFBEB" stroke="#1E293B" strokeWidth="2" />
          <path d="M10 18h6M10 28h6M10 38h6M10 46h6" stroke="#1E293B" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case 'plant':
      return (
        <svg viewBox="0 0 64 64" className="h-12 w-12" aria-hidden="true">
          <path d="M21 36h22l-3.5 18h-15L21 36Z" fill="#FDBA74" stroke="#1E293B" strokeWidth="2.6" strokeLinejoin="round" />
          <rect x="18" y="32" width="28" height="6" rx="3" fill="#FB923C" stroke="#1E293B" strokeWidth="2.4" />
          <path d="M32 32V18" stroke="#1E293B" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M32 24c-9 0-14-6-12-12 7 0 12 4 12 12Z" fill="#6EE7B7" stroke="#1E293B" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M32 21c9 0 14-6 12-12-7 0-12 4-12 12Z" fill="#34D399" stroke="#1E293B" strokeWidth="2.4" strokeLinejoin="round" />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 64 64" className="h-12 w-12" aria-hidden="true">
          <path
            d="M32 8l6.8 14.2 15.6 2.1-11.4 10.9 2.8 15.5L32 43.2 18.2 50.7l2.8-15.5L9.6 24.3l15.6-2.1L32 8Z"
            fill="#FDE047"
            stroke="#1E293B"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <circle cx="27" cy="30" r="1.6" fill="#1E293B" />
          <circle cx="37" cy="30" r="1.6" fill="#1E293B" />
          <path d="M29 35c1.5 1.5 4.5 1.5 6 0" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'cat':
      return (
        <svg viewBox="0 0 64 64" className="h-12 w-12" aria-hidden="true">
          <path
            d="M15 24l4-12 9 7a16 16 0 0 1 8 0l9-7 4 12v14c0 10-8 16-17 16s-17-6-17-16V24Z"
            fill="#DDD6FE"
            stroke="#1E293B"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <circle cx="25" cy="34" r="2" fill="#1E293B" />
          <circle cx="39" cy="34" r="2" fill="#1E293B" />
          <path d="M30 39l2 2 2-2" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M11 35h7M11 40h7M46 35h7M46 40h7" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'cassette':
      return (
        <svg viewBox="0 0 64 64" className="h-12 w-12" aria-hidden="true">
          <rect x="8" y="16" width="48" height="32" rx="6" fill="#BAE6FD" stroke="#1E293B" strokeWidth="2.6" />
          <rect x="15" y="22" width="34" height="14" rx="3" fill="#FFFBEB" stroke="#1E293B" strokeWidth="2" />
          <circle cx="23" cy="29" r="3.5" fill="#1E293B" />
          <circle cx="41" cy="29" r="3.5" fill="#1E293B" />
          <path d="M27 29h10" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M18 48l3-7h22l3 7" fill="#7DD3FC" stroke="#1E293B" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function Sticker({
  kind,
  label,
  rotation = -3,
  selected = false,
  onSelect,
  className = '',
}: StickerProps) {
  const prefersReducedMotion = useReducedMotion();
  const displayLabel = label ?? STICKER_LABELS[kind];

  return (
    <motion.button
      type="button"
      onClick={() => onSelect?.(kind)}
      aria-pressed={selected}
      aria-label={`${displayLabel} sticker`}
      initial={false}
      animate={{ rotate: prefersReducedMotion ? 0 : rotation }}
      whileHover={prefersReducedMotion ? undefined : { rotate: 0, y: -4, scale: 1.05 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className={[
        'group inline-flex flex-col items-center gap-1.5 p-3 rounded-[24px] cursor-pointer select-none',
        'bg-[var(--bg-surface)] border-2 border-[var(--sticker-border)] shadow-[var(--shadow-sticker)]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
        selected ? 'ring-2 ring-[var(--accent)]' : '',
        className,
      ].join(' ')}
    >
      <StickerArtwork kind={kind} />
      <span className="text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0">
        {displayLabel}
      </span>
    </motion.button>
  );
}
