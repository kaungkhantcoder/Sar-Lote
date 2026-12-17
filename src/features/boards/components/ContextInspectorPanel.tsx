import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Bold,
  Clipboard,
  Copy,
  Group,
  Italic,
  Lock,
  Trash2,
  Ungroup,
  Unlock,
} from 'lucide-react';
import { STICKY_COLORS, type StickyColor } from '../../../lib/schemas.ts';
import { STICKY_SWATCH_META } from '../../design-system/tokens.ts';
import { useCanvasStore } from '../canvasStore.ts';
import {
  BOARD_FONT_CHOICES,
  IMAGE_FRAME_STYLES,
  SHAPE_KINDS,
  STICKY_DECORATIONS,
  type BoardFontChoice,
  type CanvasObject,
  type ImageFrameStyle,
  type ShapeKind,
  type StickyDecoration,
} from '../types.ts';

const TEXT_COLORS = ['#1B1E1A', '#1F6F54', '#BE3060', '#2B54D1', '#7C3AED', '#F3F4F6'] as const;
const SHAPE_FILLS = ['#C7F5DC', '#FAD2E6', '#FDF0A6', '#C9E8FD', '#E3DAFE', '#FFFFFF'] as const;

export function ContextInspectorPanel() {
  const prefersReducedMotion = useReducedMotion();
  const selectedIds = useCanvasStore((s) => s.selectedIds);
  const orderedIds = useCanvasStore((s) => s.orderedIds);
  const objectsById = useCanvasStore((s) => s.objectsById);
  const clipboardCount = useCanvasStore((s) => s.clipboard.length);

  const updateSelectedObjects = useCanvasStore((s) => s.updateSelectedObjects);
  const bringToFront = useCanvasStore((s) => s.bringToFront);
  const bringForward = useCanvasStore((s) => s.bringForward);
  const sendBackward = useCanvasStore((s) => s.sendBackward);
  const sendToBack = useCanvasStore((s) => s.sendToBack);
  const duplicateSelected = useCanvasStore((s) => s.duplicateSelected);
  const copySelected = useCanvasStore((s) => s.copySelected);
  const pasteClipboard = useCanvasStore((s) => s.pasteClipboard);
  const toggleLockSelected = useCanvasStore((s) => s.toggleLockSelected);
  const groupSelected = useCanvasStore((s) => s.groupSelected);
  const ungroupSelected = useCanvasStore((s) => s.ungroupSelected);
  const deleteSelected = useCanvasStore((s) => s.deleteSelected);

  const selectedObjects = selectedIds
    .map((id) => objectsById[id])
    .filter((o): o is CanvasObject => Boolean(o));

  const primary = selectedObjects.length === 1 ? selectedObjects[0] : null;
  const allLocked = selectedObjects.length > 0 && selectedObjects.every((o) => o.locked);
  const anyLocked = selectedObjects.some((o) => o.locked);
  const anyGrouped = selectedObjects.some((o) => Boolean(o.groupId));
  const canGroup = selectedObjects.filter((o) => o.type !== 'connector').length >= 2;

  const supportsSwatchColor =
    selectedObjects.length > 0 &&
    selectedObjects.every(
      (o) => o.type === 'sticky' || o.type === 'checklist' || o.type === 'deadline_card',
    );
  const supportsFont =
    selectedObjects.length > 0 &&
    selectedObjects.every(
      (o) =>
        o.type === 'sticky' ||
        o.type === 'text' ||
        o.type === 'checklist' ||
        o.type === 'shape' ||
        o.type === 'deadline_card',
    );
  const supportsFontSize =
    selectedObjects.length > 0 &&
    selectedObjects.every((o) => o.type === 'sticky' || o.type === 'text');
  const supportsTextFormat =
    selectedObjects.length > 0 && selectedObjects.every((o) => o.type === 'text');

  // Layer boundary checks for disabled states
  const selectedSet = new Set(selectedIds);
  const canMoveUp = orderedIds.some(
    (id, idx) => selectedSet.has(id) && idx < orderedIds.length - 1 && !selectedSet.has(orderedIds[idx + 1]),
  );
  const canMoveDown = orderedIds.some(
    (id, idx) => selectedSet.has(id) && idx > 0 && !selectedSet.has(orderedIds[idx - 1]),
  );

  const avgOpacity =
    selectedObjects.length > 0
      ? Math.round(
          (selectedObjects.reduce((acc, o) => acc + (o.opacity ?? 1), 0) / selectedObjects.length) *
            100,
        )
      : 100;

  return (
    <AnimatePresence>
      {selectedObjects.length > 0 && (
        <motion.aside
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 24 }}
          transition={{ type: 'spring', stiffness: 420, damping: 30 }}
          onPointerDown={(e) => e.stopPropagation()}
          aria-label="Selected object inspector"
          className="fixed top-20 right-4 z-30 w-68 rounded-[20px] bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-4 space-y-4 max-h-[calc(100vh-140px)] overflow-y-auto"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold">
              {selectedObjects.length > 1
                ? `${selectedObjects.length} objects selected`
                : primary
                  ? `${primary.type.charAt(0).toUpperCase()}${primary.type.slice(1)} style`
                  : 'Selection'}
            </h3>
            <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
              {primary ? `${Math.round(primary.rotation)}°` : `${avgOpacity}%`}
            </span>
          </div>

          {/* Sticky & Checklist Swatch Color (single & multi-select) */}
          {supportsSwatchColor && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[var(--text-muted)]">Color</p>
              <div className="flex items-center gap-2">
                {STICKY_COLORS.map((colorKey: StickyColor) => {
                  const swatch = STICKY_SWATCH_META[colorKey];
                  const active = selectedObjects.every(
                    (o) =>
                      (o.type === 'sticky' || o.type === 'checklist' || o.type === 'deadline_card') &&
                      o.color === colorKey,
                  );
                  return (
                    <button
                      key={colorKey}
                      type="button"
                      disabled={allLocked}
                      aria-label={`Color ${swatch.label}`}
                      onClick={() => updateSelectedObjects({ color: colorKey }, true)}
                      style={{ backgroundColor: swatch.dotHex }}
                      className={[
                        'h-6 w-6 rounded-full border border-black/15 cursor-pointer transition-transform disabled:opacity-40 disabled:cursor-not-allowed',
                        active ? 'ring-2 ring-[var(--accent)] scale-110' : 'hover:scale-105',
                      ].join(' ')}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Sticky & Deadline card decoration */}
          {(primary?.type === 'sticky' || primary?.type === 'deadline_card') && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[var(--text-muted)]">Decoration</p>
              <div className="grid grid-cols-3 gap-1.5">
                {STICKY_DECORATIONS.map((dec: StickyDecoration) => (
                  <button
                    key={dec}
                    type="button"
                    disabled={allLocked}
                    onClick={() => updateSelectedObjects({ decoration: dec }, true)}
                    className={[
                      'py-1.5 rounded-[8px] border text-xs font-medium capitalize cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                      primary.decoration === dec
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                        : 'border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]',
                    ].join(' ')}
                  >
                    {dec}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Font family selector (single & multi-select) */}
          {supportsFont && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[var(--text-muted)]">Font</p>
              <div className="grid grid-cols-3 gap-1.5">
                {BOARD_FONT_CHOICES.map((font: BoardFontChoice) => {
                  const active = selectedObjects.every(
                    (o) => 'font' in o && o.font === font,
                  );
                  return (
                    <button
                      key={font}
                      type="button"
                      disabled={allLocked}
                      onClick={() => updateSelectedObjects({ font }, true)}
                      className={[
                        'py-1.5 rounded-[8px] border text-xs font-medium capitalize cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                          : 'border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]',
                      ].join(' ')}
                    >
                      {font === 'display' ? 'Playful' : font === 'mono' ? 'Mono' : 'Clean'}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Font size (single & multi-select) */}
          {supportsFontSize && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[var(--text-muted)]">Text size</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(['sm', 'md', 'lg'] as const).map((sz) => {
                  const active = selectedObjects.every(
                    (o) => (o.type === 'sticky' || o.type === 'text') && o.fontSize === sz,
                  );
                  return (
                    <button
                      key={sz}
                      type="button"
                      disabled={allLocked}
                      onClick={() => updateSelectedObjects({ fontSize: sz }, true)}
                      className={[
                        'py-1.5 rounded-[8px] border text-xs font-semibold uppercase cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                          : 'border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]',
                      ].join(' ')}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Text block rich formatting */}
          {supportsTextFormat && (
            <>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={allLocked}
                  onClick={() => {
                    const nextBold = !selectedObjects.every((o) => o.type === 'text' && o.bold);
                    updateSelectedObjects({ bold: nextBold }, true);
                  }}
                  aria-pressed={selectedObjects.every((o) => o.type === 'text' && o.bold)}
                  className={[
                    'flex-1 h-9 rounded-[8px] border flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer disabled:opacity-40',
                    selectedObjects.every((o) => o.type === 'text' && o.bold)
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                      : 'border-[var(--border-hairline)]',
                  ].join(' ')}
                >
                  <Bold className="h-3.5 w-3.5" />
                  <span>Bold</span>
                </button>
                <button
                  type="button"
                  disabled={allLocked}
                  onClick={() => {
                    const nextItalic = !selectedObjects.every((o) => o.type === 'text' && o.italic);
                    updateSelectedObjects({ italic: nextItalic }, true);
                  }}
                  aria-pressed={selectedObjects.every((o) => o.type === 'text' && o.italic)}
                  className={[
                    'flex-1 h-9 rounded-[8px] border flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer disabled:opacity-40',
                    selectedObjects.every((o) => o.type === 'text' && o.italic)
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                      : 'border-[var(--border-hairline)]',
                  ].join(' ')}
                >
                  <Italic className="h-3.5 w-3.5" />
                  <span>Italic</span>
                </button>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[var(--text-muted)]">Ink color</p>
                <div className="flex items-center gap-2">
                  {TEXT_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      disabled={allLocked}
                      onClick={() => updateSelectedObjects({ colorHex: hex }, true)}
                      style={{ backgroundColor: hex }}
                      className={[
                        'h-6 w-6 rounded-full border border-[var(--border-hairline)] cursor-pointer disabled:opacity-40',
                        selectedObjects.every((o) => o.type === 'text' && o.colorHex === hex)
                          ? 'ring-2 ring-[var(--accent)] scale-110'
                          : '',
                      ].join(' ')}
                    />
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Image frame style */}
          {primary?.type === 'image' && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[var(--text-muted)]">Photo frame</p>
              <div className="grid grid-cols-3 gap-1.5">
                {IMAGE_FRAME_STYLES.map((style: ImageFrameStyle) => (
                  <button
                    key={style}
                    type="button"
                    disabled={allLocked}
                    onClick={() => updateSelectedObjects({ frameStyle: style }, true)}
                    className={[
                      'py-1.5 rounded-[8px] border text-xs font-medium capitalize cursor-pointer disabled:opacity-40',
                      primary.frameStyle === style
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                        : 'border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]',
                    ].join(' ')}
                  >
                    {style}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Shape kind & fill */}
          {primary?.type === 'shape' && (
            <>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[var(--text-muted)]">Shape</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {SHAPE_KINDS.map((kind: ShapeKind) => (
                    <button
                      key={kind}
                      type="button"
                      disabled={allLocked}
                      onClick={() => updateSelectedObjects({ shapeKind: kind }, true)}
                      className={[
                        'py-1.5 px-1 rounded-[8px] border text-[11px] font-medium capitalize cursor-pointer truncate disabled:opacity-40',
                        primary.shapeKind === kind
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                          : 'border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]',
                      ].join(' ')}
                    >
                      {kind === 'rounded_rect' ? 'Box' : kind}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[var(--text-muted)]">Fill</p>
                <div className="flex items-center gap-2">
                  {SHAPE_FILLS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      disabled={allLocked}
                      onClick={() => updateSelectedObjects({ fillHex: hex }, true)}
                      style={{ backgroundColor: hex }}
                      className={[
                        'h-6 w-6 rounded-full border border-black/15 cursor-pointer disabled:opacity-40',
                        primary.fillHex === hex ? 'ring-2 ring-[var(--accent)] scale-110' : '',
                      ].join(' ')}
                    />
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Opacity */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--text-muted)]">Opacity</span>
              <span className="font-mono-tabular text-[var(--text-muted)]">{avgOpacity}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              disabled={allLocked}
              value={avgOpacity}
              aria-label="Object opacity"
              onChange={(e) =>
                updateSelectedObjects({ opacity: Number(e.target.value) / 100 }, true)
              }
              className="w-full accent-[var(--accent)] cursor-pointer disabled:opacity-40"
            />
          </div>

          {/* Layering: Front / Forward / Backward / Back */}
          <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
            <p className="text-xs font-semibold text-[var(--text-muted)]">Layer order</p>
            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                disabled={!canMoveUp}
                title="Bring to front"
                aria-label="Bring to front"
                onClick={() => bringToFront(selectedIds)}
                className="h-9 rounded-[8px] border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] disabled:opacity-35 disabled:cursor-not-allowed text-[11px] font-medium inline-flex flex-col items-center justify-center cursor-pointer"
              >
                <ArrowUpToLine className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={!canMoveUp}
                title="Bring forward"
                aria-label="Bring forward"
                onClick={() => bringForward(selectedIds)}
                className="h-9 rounded-[8px] border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] disabled:opacity-35 disabled:cursor-not-allowed text-[11px] font-medium inline-flex flex-col items-center justify-center cursor-pointer"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={!canMoveDown}
                title="Send backward"
                aria-label="Send backward"
                onClick={() => sendBackward(selectedIds)}
                className="h-9 rounded-[8px] border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] disabled:opacity-35 disabled:cursor-not-allowed text-[11px] font-medium inline-flex flex-col items-center justify-center cursor-pointer"
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={!canMoveDown}
                title="Send to back"
                aria-label="Send to back"
                onClick={() => sendToBack(selectedIds)}
                className="h-9 rounded-[8px] border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] disabled:opacity-35 disabled:cursor-not-allowed text-[11px] font-medium inline-flex flex-col items-center justify-center cursor-pointer"
              >
                <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Lock & Group */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => toggleLockSelected()}
                className="h-9 px-2.5 rounded-[8px] border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {allLocked ? (
                  <>
                    <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Unlock</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Lock</span>
                  </>
                )}
              </button>

              {anyGrouped ? (
                <button
                  type="button"
                  onClick={() => ungroupSelected()}
                  className="h-9 px-2.5 rounded-[8px] border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Ungroup className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ungroup</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!canGroup}
                  onClick={() => groupSelected()}
                  className="h-9 px-2.5 rounded-[8px] border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] disabled:opacity-35 disabled:cursor-not-allowed text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Group className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Group</span>
                </button>
              )}
            </div>

            {/* Copy / Paste */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => copySelected()}
                className="h-9 px-2.5 rounded-[8px] border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy</span>
              </button>
              <button
                type="button"
                disabled={clipboardCount === 0}
                onClick={() => pasteClipboard()}
                className="h-9 px-2.5 rounded-[8px] border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] disabled:opacity-35 disabled:cursor-not-allowed text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Clipboard className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Paste</span>
              </button>
            </div>

            {/* Duplicate + Delete */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => duplicateSelected()}
                className="h-9 px-2.5 rounded-[8px] border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Duplicate</span>
              </button>
              <button
                type="button"
                disabled={anyLocked && selectedObjects.every((o) => o.locked)}
                onClick={() => deleteSelected()}
                className="h-9 px-2.5 rounded-[8px] border border-[var(--danger)]/30 bg-[var(--danger-soft)] text-[var(--danger)] hover:brightness-95 disabled:opacity-35 disabled:cursor-not-allowed text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
