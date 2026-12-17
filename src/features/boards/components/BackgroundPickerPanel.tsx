import { motion, useReducedMotion } from 'framer-motion';
import { Check, Moon, Sun, X } from 'lucide-react';
import { getCopy } from '../../../lib/i18n.ts';
import type { ColorMode, ThemeId } from '../../../lib/schemas.ts';
import { THEME_PALETTES } from '../../design-system/tokens.ts';
import { useCanvasStore } from '../canvasStore.ts';
import { BACKGROUND_PATTERNS, type BackgroundPattern } from '../types.ts';

interface BackgroundPickerPanelProps {
  open: boolean;
  onClose: () => void;
}

const PATTERN_LABELS: Record<BackgroundPattern, string> = {
  dots: 'Dotted',
  grid: 'Graph Grid',
  lines: 'Notebook Lines',
  checker: 'Soft Checker',
  paper: 'Warm Paper',
  solid: 'Clean Solid',
};

const BG_COLOR_PRESETS = [
  { label: 'Theme Default', hex: '' },
  { label: 'Warm Cream', hex: '#FAF9F6' },
  { label: 'Matcha Mist', hex: '#EFF7F2' },
  { label: 'Blush Milk', hex: '#FFF5F8' },
  { label: 'Sky Paper', hex: '#F2F7FE' },
  { label: 'Butter Note', hex: '#FEFCE8' },
  { label: 'Obsidian', hex: '#0B0C10' },
  { label: 'Deep Pine', hex: '#0F1713' },
] as const;

export function BackgroundPickerPanel({ open, onClose }: BackgroundPickerPanelProps) {
  const prefersReducedMotion = useReducedMotion();
  const copy = getCopy('en');

  const themeId = useCanvasStore((s) => s.themeId);
  const colorMode = useCanvasStore((s) => s.colorMode);
  const backgroundPattern = useCanvasStore((s) => s.backgroundPattern);
  const backgroundColor = useCanvasStore((s) => s.backgroundColor);
  const setBoardTheme = useCanvasStore((s) => s.setBoardTheme);
  const setBoardBackground = useCanvasStore((s) => s.setBoardBackground);

  if (!open) return null;

  return (
    <motion.aside
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -10, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      onPointerDown={(e) => e.stopPropagation()}
      aria-label="Board theme and background customization"
      className="fixed top-16 left-4 z-40 w-[min(92vw,340px)] rounded-[20px] bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-4 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold">Board look &amp; paper</h3>
          <p className="text-xs text-[var(--text-muted)]">Saved per board</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close board customization"
          className="h-8 w-8 rounded-[8px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Mode toggle */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--text-muted)]">Appearance</span>
        <div className="inline-flex items-center gap-1 p-1 rounded-[10px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
          {(['light', 'dark'] as const).map((mode: ColorMode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setBoardTheme(themeId, mode)}
              className={[
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] text-xs font-semibold cursor-pointer transition-colors',
                colorMode === mode
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
              ].join(' ')}
            >
              {mode === 'light' ? <Sun className="h-3 w-3" /> : <Moon className="h-3 w-3" />}
              <span className="capitalize">{mode}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 4 Design System Themes */}
      <div className="space-y-2">
        <span className="text-xs font-semibold text-[var(--text-muted)]">Board theme</span>
        <div className="grid grid-cols-2 gap-2">
          {THEME_PALETTES.map((p) => {
            const swatch = p.swatches[colorMode];
            const active = themeId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setBoardTheme(p.id as ThemeId)}
                className={[
                  'p-2.5 rounded-[12px] border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors',
                  active
                    ? 'border-[var(--accent)] bg-[var(--bg-subtle)]'
                    : 'border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]',
                ].join(' ')}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1 mb-1">
                    <span className="h-3 w-3 rounded-full border border-black/15" style={{ backgroundColor: swatch.canvas }} />
                    <span className="h-3 w-3 rounded-full border border-black/15" style={{ backgroundColor: swatch.accent }} />
                  </div>
                  <p className="text-xs font-semibold truncate">{copy.themes[p.id].name}</p>
                </div>
                {active && <Check className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Pattern selector */}
      <div className="space-y-2">
        <span className="text-xs font-semibold text-[var(--text-muted)]">Canvas pattern</span>
        <div className="grid grid-cols-3 gap-1.5">
          {BACKGROUND_PATTERNS.map((pat) => (
            <button
              key={pat}
              type="button"
              onClick={() => setBoardBackground(pat)}
              className={[
                'px-2 py-2 rounded-[10px] border text-xs font-medium cursor-pointer transition-colors truncate',
                backgroundPattern === pat
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                  : 'border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]',
              ].join(' ')}
            >
              {PATTERN_LABELS[pat]}
            </button>
          ))}
        </div>
      </div>

      {/* Background solid color presets */}
      <div className="space-y-2">
        <span className="text-xs font-semibold text-[var(--text-muted)]">Paper tint</span>
        <div className="flex flex-wrap items-center gap-2">
          {BG_COLOR_PRESETS.map((preset) => {
            const selected = backgroundColor === preset.hex;
            return (
              <button
                key={preset.label}
                type="button"
                title={preset.label}
                aria-label={preset.label}
                onClick={() => setBoardBackground(backgroundPattern, preset.hex)}
                style={{
                  backgroundColor: preset.hex || 'var(--bg-canvas)',
                }}
                className={[
                  'h-7 w-7 rounded-full border border-[var(--border-hairline)] cursor-pointer flex items-center justify-center transition-transform',
                  selected ? 'ring-2 ring-[var(--accent)] scale-110' : 'hover:scale-105',
                ].join(' ')}
              >
                {preset.hex === '' && (
                  <span className="text-[9px] font-bold text-[var(--text-muted)]">Auto</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </motion.aside>
  );
}
