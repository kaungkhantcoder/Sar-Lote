import type { ReactNode } from 'react';

export interface StickerDefinition {
  id: string;
  label: string;
  category: 'Study' | 'Food' | 'Nature' | 'Pals' | 'Vibes';
  keywords: string[];
  render: () => ReactNode;
}

const INK = '#1E293B';

export const STICKER_LIBRARY: readonly StickerDefinition[] = [
  {
    id: 'matcha',
    label: 'Matcha Latte',
    category: 'Food',
    keywords: ['coffee', 'tea', 'matcha', 'cup', 'drink'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <path d="M22 14c0-3 3-4 3-7M31 14c0-3 3-4 3-7M40 14c0-3 3-4 3-7" stroke="#64748B" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <path d="M16 24h28v17a14 14 0 0 1-28 0V24Z" fill="#A7F3D0" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M44 27h5a5 5 0 0 1 0 10h-5" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
        <ellipse cx="30" cy="24" rx="14" ry="4" fill="#ECFDF5" stroke={INK} strokeWidth="2.4" />
        <circle cx="24" cy="32" r="1.5" fill={INK} />
        <circle cx="36" cy="32" r="1.5" fill={INK} />
        <path d="M26 36c1.8 2 6.2 2 8 0" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
      </svg>
    ),
  },
  {
    id: 'coffee',
    label: 'Iced Coffee',
    category: 'Food',
    keywords: ['coffee', 'iced', 'latte', 'boba', 'cafe'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <path d="M36 8l-4 14" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
        <path d="M18 22h28l-4 30H22l-4-30Z" fill="#FDE68A" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M20 33h24l-2 19H22l-2-19Z" fill="#D97706" opacity="0.55" />
        <rect x="15" y="18" width="34" height="6" rx="3" fill="#FFFBEB" stroke={INK} strokeWidth="2.4" />
        <circle cx="27" cy="39" r="1.5" fill={INK} />
        <circle cx="37" cy="39" r="1.5" fill={INK} />
        <path d="M29 43c1.5 1.5 4.5 1.5 6 0" stroke={INK} strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
    ),
  },
  {
    id: 'croissant',
    label: 'Croissant',
    category: 'Food',
    keywords: ['bread', 'pastry', 'bakery', 'breakfast'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <path d="M12 42c-2-12 8-22 20-22s22 10 20 22c-5 3-10 1-12-3h-16c-2 4-7 6-12 3Z" fill="#FCD34D" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M24 22l-2 17M40 22l2 17" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="28" cy="31" r="1.4" fill={INK} />
        <circle cx="36" cy="31" r="1.4" fill={INK} />
        <path d="M30 35c1.2 1.2 2.8 1.2 4 0" stroke={INK} strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
    ),
  },
  {
    id: 'bento',
    label: 'Onigiri',
    category: 'Food',
    keywords: ['rice', 'snack', 'lunch', 'onigiri', 'food'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <path d="M32 12c9 0 21 18 21 30 0 7-6 10-21 10S11 49 11 42c0-12 12-30 21-30Z" fill="#FFFFFF" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M21 40h22v11c-6 1.5-16 1.5-22 0V40Z" fill="#334155" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
        <circle cx="26" cy="30" r="1.6" fill={INK} />
        <circle cx="38" cy="30" r="1.6" fill={INK} />
        <circle cx="22" cy="33" r="2.2" fill="#FDA4AF" />
        <circle cx="42" cy="33" r="2.2" fill="#FDA4AF" />
        <path d="M29 34c1.5 1.5 4.5 1.5 6 0" stroke={INK} strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
    ),
  },
  {
    id: 'notebook',
    label: 'Study Book',
    category: 'Study',
    keywords: ['book', 'notebook', 'journal', 'notes'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect x="14" y="10" width="36" height="44" rx="6" fill="#FBCFE8" stroke={INK} strokeWidth="2.6" />
        <rect x="20" y="10" width="4" height="44" fill="#F472B6" stroke={INK} strokeWidth="2" />
        <rect x="29" y="20" width="14" height="9" rx="2" fill="#FFFBEB" stroke={INK} strokeWidth="2" />
        <path d="M10 18h6M10 28h6M10 38h6M10 46h6" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'pencil',
    label: 'Magic Pencil',
    category: 'Study',
    keywords: ['pen', 'pencil', 'write', 'draw'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <g transform="rotate(-35 32 32)">
          <rect x="25" y="14" width="14" height="32" rx="2" fill="#FDE047" stroke={INK} strokeWidth="2.6" />
          <path d="M25 18h14v-6a3 3 0 0 0-3-3h-8a3 3 0 0 0-3 3v6Z" fill="#FDA4AF" stroke={INK} strokeWidth="2.6" />
          <path d="M25 46l7 10 7-10H25Z" fill="#FDE68A" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M30 53l2 3 2-3h-4Z" fill={INK} />
        </g>
      </svg>
    ),
  },
  {
    id: 'backpack',
    label: 'Study Bag',
    category: 'Study',
    keywords: ['bag', 'backpack', 'school', 'campus'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <path d="M24 14a8 8 0 0 1 16 0" fill="none" stroke={INK} strokeWidth="2.6" />
        <rect x="15" y="16" width="34" height="36" rx="11" fill="#93C5FD" stroke={INK} strokeWidth="2.6" />
        <rect x="20" y="32" width="24" height="14" rx="5" fill="#DBEAFE" stroke={INK} strokeWidth="2.4" />
        <path d="M24 25h16" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'trophy',
    label: 'Exam Ace',
    category: 'Study',
    keywords: ['trophy', 'win', 'goal', 'award', 'grade'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <path d="M18 16h28v13a14 14 0 0 1-28 0V16Z" fill="#FDE047" stroke={INK} strokeWidth="2.6" />
        <path d="M18 19h-6a4 4 0 0 0 0 8h6M46 19h6a4 4 0 0 1 0 8h-6" fill="none" stroke={INK} strokeWidth="2.4" />
        <path d="M32 43v7M23 50h18" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'plant',
    label: 'Desk Sprout',
    category: 'Nature',
    keywords: ['plant', 'leaf', 'sprout', 'pot', 'grow'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <path d="M21 36h22l-3.5 18h-15L21 36Z" fill="#FDBA74" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
        <rect x="18" y="32" width="28" height="6" rx="3" fill="#FB923C" stroke={INK} strokeWidth="2.4" />
        <path d="M32 32V18" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M32 24c-9 0-14-6-12-12 7 0 12 4 12 12Z" fill="#6EE7B7" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M32 21c9 0 14-6 12-12-7 0-12 4-12 12Z" fill="#34D399" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'cactus',
    label: 'Cozy Cactus',
    category: 'Nature',
    keywords: ['cactus', 'succulent', 'plant', 'desk'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <path d="M21 40h22l-3 14H24l-3-14Z" fill="#FCA5A5" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
        <rect x="25" y="16" width="14" height="24" rx="7" fill="#6EE7B7" stroke={INK} strokeWidth="2.6" />
        <path d="M25 27h-5a3 3 0 0 1-3-3v-4M39 24h5a3 3 0 0 0 3-3v-3" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="29" cy="26" r="1.3" fill={INK} />
        <circle cx="35" cy="26" r="1.3" fill={INK} />
      </svg>
    ),
  },
  {
    id: 'tulip',
    label: 'Pink Tulip',
    category: 'Nature',
    keywords: ['flower', 'tulip', 'bloom', 'spring'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <path d="M32 32v22" stroke="#15803D" strokeWidth="3" strokeLinecap="round" />
        <path d="M32 46c-8-1-12-5-11-10 6 0 10 3 11 10Z" fill="#86EFAC" stroke={INK} strokeWidth="2.2" />
        <path d="M20 20c0 9 5 14 12 14s12-5 12-14l-6 4-6-8-6 8-6-4Z" fill="#F9A8D4" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'rainbow',
    label: 'Pastel Arc',
    category: 'Nature',
    keywords: ['rainbow', 'sky', 'happy', 'pastel'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <path d="M12 42a20 20 0 0 1 40 0" fill="none" stroke="#F9A8D4" strokeWidth="6" strokeLinecap="round" />
        <path d="M18 42a14 14 0 0 1 28 0" fill="none" stroke="#FDE047" strokeWidth="6" strokeLinecap="round" />
        <path d="M24 42a8 8 0 0 1 16 0" fill="none" stroke="#86EFAC" strokeWidth="6" strokeLinecap="round" />
        <circle cx="14" cy="44" r="6" fill="#FFFFFF" stroke={INK} strokeWidth="2.2" />
        <circle cx="50" cy="44" r="6" fill="#FFFFFF" stroke={INK} strokeWidth="2.2" />
      </svg>
    ),
  },
  {
    id: 'cloud',
    label: 'Daydream',
    category: 'Nature',
    keywords: ['cloud', 'sky', 'fluffy', 'idea'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <path d="M18 44h28a9 9 0 0 0 1-18 13 13 0 0 0-25-3 10 10 0 0 0-4 21Z" fill="#E0F2FE" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
        <circle cx="27" cy="34" r="1.5" fill={INK} />
        <circle cx="37" cy="34" r="1.5" fill={INK} />
        <path d="M30 38c1.5 1.3 2.5 1.3 4 0" stroke={INK} strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
    ),
  },
  {
    id: 'moon',
    label: 'Night Study',
    category: 'Nature',
    keywords: ['moon', 'night', 'sleep', 'late'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <path d="M38 14a18 18 0 1 0 13 29 14 14 0 0 1-13-29Z" fill="#FDE047" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
        <circle cx="46" cy="20" r="2.2" fill="#FDE047" stroke={INK} strokeWidth="1.6" />
      </svg>
    ),
  },
  {
    id: 'star',
    label: 'Pixel Star',
    category: 'Vibes',
    keywords: ['star', 'sparkle', 'favorite', 'gold'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <path d="M32 8l6.8 14.2 15.6 2.1-11.4 10.9 2.8 15.5L32 43.2 18.2 50.7l2.8-15.5L9.6 24.3l15.6-2.1L32 8Z" fill="#FDE047" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
        <circle cx="27" cy="30" r="1.6" fill={INK} />
        <circle cx="37" cy="30" r="1.6" fill={INK} />
        <path d="M29 35c1.5 1.5 4.5 1.5 6 0" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
      </svg>
    ),
  },
  {
    id: 'heart',
    label: 'Love Note',
    category: 'Vibes',
    keywords: ['heart', 'love', 'like', 'pink'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <path d="M32 52S11 38 11 23a11 11 0 0 1 21-4.5A11 11 0 0 1 53 23c0 15-21 29-21 29Z" fill="#F472B6" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
        <circle cx="25" cy="26" r="1.5" fill={INK} />
        <circle cx="39" cy="26" r="1.5" fill={INK} />
        <path d="M29 31c1.5 1.5 4.5 1.5 6 0" stroke={INK} strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
    ),
  },
  {
    id: 'cat',
    label: 'Focus Cat',
    category: 'Pals',
    keywords: ['cat', 'kitty', 'pet', 'animal'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <path d="M15 24l4-12 9 7a16 16 0 0 1 8 0l9-7 4 12v14c0 10-8 16-17 16s-17-6-17-16V24Z" fill="#DDD6FE" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
        <circle cx="25" cy="34" r="2" fill={INK} />
        <circle cx="39" cy="34" r="2" fill={INK} />
        <path d="M30 39l2 2 2-2" stroke={INK} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M11 35h7M11 40h7M46 35h7M46 40h7" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'shiba',
    label: 'Study Pup',
    category: 'Pals',
    keywords: ['dog', 'puppy', 'shiba', 'pet'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <path d="M16 25l3-13 9 7h8l9-7 3 13v13c0 10-7 16-16 16s-16-6-16-16V25Z" fill="#FCD34D" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
        <ellipse cx="32" cy="42" rx="11" ry="8" fill="#FFFBEB" />
        <circle cx="25" cy="33" r="1.9" fill={INK} />
        <circle cx="39" cy="33" r="1.9" fill={INK} />
        <ellipse cx="32" cy="39" rx="2.5" ry="1.8" fill={INK} />
      </svg>
    ),
  },
  {
    id: 'frog',
    label: 'Chill Frog',
    category: 'Pals',
    keywords: ['frog', 'toad', 'green', 'cute'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <circle cx="22" cy="21" r="7" fill="#86EFAC" stroke={INK} strokeWidth="2.6" />
        <circle cx="42" cy="21" r="7" fill="#86EFAC" stroke={INK} strokeWidth="2.6" />
        <ellipse cx="32" cy="38" rx="19" ry="14" fill="#86EFAC" stroke={INK} strokeWidth="2.6" />
        <circle cx="22" cy="21" r="2.2" fill={INK} />
        <circle cx="42" cy="21" r="2.2" fill={INK} />
        <circle cx="20" cy="37" r="3" fill="#FDA4AF" />
        <circle cx="44" cy="37" r="3" fill="#FDA4AF" />
        <path d="M26 39c3 3 9 3 12 0" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
      </svg>
    ),
  },
  {
    id: 'bunny',
    label: 'Mochi Bunny',
    category: 'Pals',
    keywords: ['bunny', 'rabbit', 'mochi', 'cute'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <ellipse cx="24" cy="18" rx="5" ry="12" fill="#FFFFFF" stroke={INK} strokeWidth="2.6" />
        <ellipse cx="40" cy="18" rx="5" ry="12" fill="#FFFFFF" stroke={INK} strokeWidth="2.6" />
        <ellipse cx="32" cy="39" rx="17" ry="14" fill="#FFFFFF" stroke={INK} strokeWidth="2.6" />
        <circle cx="26" cy="37" r="1.8" fill={INK} />
        <circle cx="38" cy="37" r="1.8" fill={INK} />
        <circle cx="21" cy="41" r="2.6" fill="#FBCFE8" />
        <circle cx="43" cy="41" r="2.6" fill="#FBCFE8" />
        <path d="M30 41l2 2 2-2" stroke={INK} strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
    ),
  },
  {
    id: 'duck',
    label: 'Lucky Duck',
    category: 'Pals',
    keywords: ['duck', 'bird', 'yellow', 'rubber'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <circle cx="32" cy="35" r="18" fill="#FEF08A" stroke={INK} strokeWidth="2.6" />
        <circle cx="25" cy="31" r="2" fill={INK} />
        <circle cx="39" cy="31" r="2" fill={INK} />
        <ellipse cx="32" cy="38" rx="6" ry="3.5" fill="#FB923C" stroke={INK} strokeWidth="2.2" />
      </svg>
    ),
  },
  {
    id: 'cassette',
    label: 'Lo-Fi Tape',
    category: 'Vibes',
    keywords: ['music', 'lofi', 'cassette', 'audio'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect x="8" y="16" width="48" height="32" rx="6" fill="#BAE6FD" stroke={INK} strokeWidth="2.6" />
        <rect x="15" y="22" width="34" height="14" rx="3" fill="#FFFBEB" stroke={INK} strokeWidth="2" />
        <circle cx="23" cy="29" r="3.5" fill={INK} />
        <circle cx="41" cy="29" r="3.5" fill={INK} />
        <path d="M27 29h10" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M18 48l3-7h22l3 7" fill="#7DD3FC" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'headphones',
    label: 'Focus Beats',
    category: 'Vibes',
    keywords: ['headphones', 'music', 'study', 'sound'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <path d="M14 36v-4a18 18 0 0 1 36 0v4" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
        <rect x="10" y="32" width="9" height="16" rx="4.5" fill="#C4B5FD" stroke={INK} strokeWidth="2.6" />
        <rect x="45" y="32" width="9" height="16" rx="4.5" fill="#C4B5FD" stroke={INK} strokeWidth="2.6" />
      </svg>
    ),
  },
  {
    id: 'camera',
    label: 'Snap Cam',
    category: 'Vibes',
    keywords: ['camera', 'photo', 'polaroid', 'memory'],
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect x="10" y="18" width="44" height="32" rx="8" fill="#FBCFE8" stroke={INK} strokeWidth="2.6" />
        <rect x="22" y="12" width="20" height="7" rx="3" fill="#F9A8D4" stroke={INK} strokeWidth="2.4" />
        <circle cx="32" cy="34" r="9" fill="#FFFFFF" stroke={INK} strokeWidth="2.6" />
        <circle cx="32" cy="34" r="4.5" fill="#38BDF8" stroke={INK} strokeWidth="2" />
        <circle cx="46" cy="24" r="2" fill="#FEF08A" />
      </svg>
    ),
  },
] as const;

export function getStickerById(id: string): StickerDefinition {
  return STICKER_LIBRARY.find((s) => s.id === id) ?? STICKER_LIBRARY[0];
}
