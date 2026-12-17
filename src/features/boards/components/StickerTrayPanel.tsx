import { motion, useReducedMotion } from 'framer-motion';
import { Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { STICKER_LIBRARY, type StickerDefinition } from '../stickerLibrary.tsx';

interface StickerTrayPanelProps {
  open: boolean;
  onClose: () => void;
  onInsertSticker: (stickerId: string) => void;
}

const CATEGORIES: Array<'All' | StickerDefinition['category']> = [
  'All',
  'Study',
  'Food',
  'Nature',
  'Pals',
  'Vibes',
];

export function StickerTrayPanel({ open, onClose, onInsertSticker }: StickerTrayPanelProps) {
  const prefersReducedMotion = useReducedMotion();
  const [queryText, setQueryText] = useState('');
  const [activeCategory, setActiveCategory] = useState<'All' | StickerDefinition['category']>('All');

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return STICKER_LIBRARY.filter((item) => {
      if (activeCategory !== 'All' && item.category !== activeCategory) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.keywords.some((kw) => kw.includes(q))
      );
    });
  }, [activeCategory, queryText]);

  if (!open) return null;

  return (
    <motion.aside
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      onPointerDown={(e) => e.stopPropagation()}
      aria-label="Sticker library"
      className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 w-[min(92vw,440px)] rounded-[20px] bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-4"
    >
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <h3 className="font-display text-sm font-bold">Cute sticker tray</h3>
          <p className="text-xs text-[var(--text-muted)]">Click or drag any sticker onto your board</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sticker tray"
          className="h-8 w-8 rounded-[8px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="relative mb-3">
        <Search
          className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="Search 24 stickers (cat, coffee, star...)"
          aria-label="Search stickers"
          className="w-full h-9 pl-8 pr-3 rounded-[10px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
        />
      </div>

      <div className="flex items-center gap-1 overflow-x-auto pb-2 mb-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setActiveCategory(cat)}
            className={[
              'px-2.5 py-1 rounded-[8px] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors',
              activeCategory === cat
                ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]',
            ].join(' ')}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5 max-h-60 overflow-y-auto p-1">
        {filtered.map((sticker) => (
          <button
            key={sticker.id}
            type="button"
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData('application/x-sarlote-sticker', sticker.id);
              e.dataTransfer.effectAllowed = 'copy';
            }}
            onClick={() => onInsertSticker(sticker.id)}
            title={sticker.label}
            aria-label={`Add ${sticker.label} sticker`}
            className="group flex flex-col items-center gap-1 p-2 rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--accent)] hover:-translate-y-0.5 transition-all cursor-grab active:cursor-grabbing"
          >
            <div className="h-10 w-10">{sticker.render()}</div>
            <span className="text-[10px] font-medium text-[var(--text-muted)] group-hover:text-[var(--text-primary)] truncate w-full text-center">
              {sticker.label}
            </span>
          </button>
        ))}
        {filtered.length === 0 && (
          <p className="col-span-full py-6 text-center text-xs text-[var(--text-muted)]">
            No stickers match "{queryText}".
          </p>
        )}
      </div>
    </motion.aside>
  );
}
