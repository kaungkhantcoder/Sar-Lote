import { CalendarClock, Check, Pin, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatDeadlineCountdown } from '../../deadlines/deadlineEngine.ts';
import { selectBoardDeadlines, useDeadlineStore } from '../../deadlines/deadlineStore.ts';
import { useDesignSystemStore } from '../../design-system/index.ts';
import { STICKY_SWATCH_META } from '../../design-system/tokens.ts';
import { normalizeTimezone } from '../../streak/streakEngine.ts';
import { generateObjectId, useCanvasStore } from '../canvasStore.ts';
import { getStickerById } from '../stickerLibrary.tsx';
import type { BoardFontChoice, CanvasObject, ShapeKind } from '../types.ts';

const FONT_CLASS: Record<BoardFontChoice, string> = {
  sans: 'font-sans',
  display: 'font-display',
  mono: 'font-mono-tabular',
};

function ShapeSvg({
  kind,
  fillHex,
  strokeHex,
}: {
  kind: ShapeKind;
  fillHex: string;
  strokeHex: string;
}) {
  switch (kind) {
    case 'rounded_rect':
      return (
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
          <rect
            x="3"
            y="3"
            width="94"
            height="94"
            rx="16"
            fill={fillHex}
            stroke={strokeHex}
            strokeWidth="3.5"
          />
        </svg>
      );
    case 'circle':
      return (
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
          <ellipse
            cx="50"
            cy="50"
            rx="46"
            ry="46"
            fill={fillHex}
            stroke={strokeHex}
            strokeWidth="3.5"
          />
        </svg>
      );
    case 'heart':
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <path
            d="M50 86S12 62 12 34a20 20 0 0 1 38-8 20 20 0 0 1 38 8c0 28-38 52-38 52Z"
            fill={fillHex}
            stroke={strokeHex}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <path
            d="M50 8l12 26 28 3.8-20.5 19.6 5 28.2L50 72 25.5 85.6l5-28.2L10 37.8 38 34 50 8Z"
            fill={fillHex}
            stroke={strokeHex}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'cloud':
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <path
            d="M24 74h52a16 16 0 0 0 2-31.8A23 23 0 0 0 33 36a18 18 0 0 0-9 38Z"
            fill={fillHex}
            stroke={strokeHex}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export function CanvasObjectRenderer({
  obj,
  isEditing,
}: {
  obj: CanvasObject;
  isEditing: boolean;
}) {
  const boardId = useCanvasStore((s) => s.boardId);
  const updateObject = useCanvasStore((s) => s.updateObject);
  const setEditingObjectId = useCanvasStore((s) => s.setEditingObjectId);
  const storeTimezone = useDesignSystemStore((s) => s.timezone);
  const timezone = useMemo(() => normalizeTimezone(storeTimezone), [storeTimezone]);
  const deadlinesById = useDeadlineStore((s) => s.deadlinesById);
  const toggleCompleteDeadline = useDeadlineStore((s) => s.toggleCompleteDeadline);
  const [newChecklistText, setNewChecklistText] = useState('');

  if (obj.type === 'sticky') {
    const swatch = STICKY_SWATCH_META[obj.color];
    const sizeClass =
      obj.fontSize === 'sm' ? 'text-xs' : obj.fontSize === 'lg' ? 'text-lg' : 'text-sm';

    return (
      <div
        style={{ backgroundColor: swatch.bgVar, color: swatch.inkVar }}
        className="relative w-full h-full rounded-[14px] p-4 shadow-[var(--shadow-card)] flex flex-col"
      >
        {obj.decoration === 'tape' && (
          <div
            aria-hidden="true"
            className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-16 h-5 rounded-[4px] bg-white/55 dark:bg-white/25 backdrop-blur-xs border border-black/10 rotate-[-2deg] pointer-events-none"
          />
        )}
        {obj.decoration === 'pin' && (
          <div
            aria-hidden="true"
            className="absolute -top-2 left-1/2 -translate-x-1/2 h-6 w-6 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] shadow-sm flex items-center justify-center pointer-events-none"
          >
            <Pin className="h-3 w-3" />
          </div>
        )}

        {isEditing ? (
          <textarea
            autoFocus
            value={obj.text}
            maxLength={1200}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => updateObject(obj.id, { text: e.target.value })}
            onBlur={() => setEditingObjectId(null)}
            className={[
              'w-full h-full resize-none bg-transparent outline-none leading-relaxed',
              FONT_CLASS[obj.font],
              sizeClass,
            ].join(' ')}
          />
        ) : (
          <div
            className={[
              'w-full h-full overflow-hidden whitespace-pre-wrap break-words leading-relaxed select-none',
              FONT_CLASS[obj.font],
              sizeClass,
            ].join(' ')}
          >
            {obj.text || 'Double-click to write...'}
          </div>
        )}
      </div>
    );
  }

  if (obj.type === 'text') {
    const sizeClass =
      obj.fontSize === 'sm'
        ? 'text-sm'
        : obj.fontSize === 'lg'
          ? 'text-2xl'
          : 'text-lg';
    return (
      <div
        style={{ color: obj.colorHex || 'var(--text-primary)' }}
        className="w-full h-full p-2 flex items-start"
      >
        {isEditing ? (
          <textarea
            autoFocus
            value={obj.text}
            maxLength={1200}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => updateObject(obj.id, { text: e.target.value })}
            onBlur={() => setEditingObjectId(null)}
            className={[
              'w-full h-full resize-none bg-transparent outline-none leading-snug',
              FONT_CLASS[obj.font],
              sizeClass,
              obj.bold ? 'font-bold' : 'font-normal',
              obj.italic ? 'italic' : '',
            ].join(' ')}
          />
        ) : (
          <div
            className={[
              'w-full h-full whitespace-pre-wrap break-words leading-snug select-none',
              FONT_CLASS[obj.font],
              sizeClass,
              obj.bold ? 'font-bold' : 'font-normal',
              obj.italic ? 'italic' : '',
            ].join(' ')}
          >
            {obj.text || 'Double-click to type...'}
          </div>
        )}
      </div>
    );
  }

  if (obj.type === 'checklist') {
    const swatch = STICKY_SWATCH_META[obj.color];
    const doneCount = obj.items.filter((i) => i.done).length;

    const handleAddItem = () => {
      const trimmed = newChecklistText.trim();
      if (!trimmed) return;
      updateObject(
        obj.id,
        {
          items: [...obj.items, { id: generateObjectId('chk'), text: trimmed.slice(0, 140), done: false }],
        },
        true,
      );
      setNewChecklistText('');
    };

    return (
      <div
        style={{ backgroundColor: swatch.bgVar, color: swatch.inkVar }}
        className={[
          'w-full h-full rounded-[14px] p-4 shadow-[var(--shadow-card)] flex flex-col justify-between gap-2 overflow-hidden',
          FONT_CLASS[obj.font],
        ].join(' ')}
      >
        <div className="space-y-2 overflow-y-auto pr-0.5">
          <div className="flex items-center justify-between gap-2">
            {isEditing ? (
              <input
                type="text"
                value={obj.title}
                maxLength={80}
                onPointerDown={(e) => e.stopPropagation()}
                onChange={(e) => updateObject(obj.id, { title: e.target.value })}
                className="w-full bg-transparent font-display text-sm font-bold outline-none border-b border-current/30"
              />
            ) : (
              <h4 className="font-display text-sm font-bold truncate">{obj.title}</h4>
            )}
            <span className="font-mono-tabular text-[11px] opacity-75 shrink-0">
              {doneCount}/{obj.items.length}
            </span>
          </div>

          <ul className="space-y-1.5">
            {obj.items.map((item) => (
              <li key={item.id} className="flex items-center gap-2 group">
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    updateObject(
                      obj.id,
                      {
                        items: obj.items.map((row) =>
                          row.id === item.id ? { ...row, done: !row.done } : row,
                        ),
                      },
                      true,
                    );
                  }}
                  aria-label={item.done ? 'Mark incomplete' : 'Mark complete'}
                  className={[
                    'h-4 w-4 rounded-[5px] border border-current/45 flex items-center justify-center shrink-0 cursor-pointer transition-colors',
                    item.done ? 'bg-current/20' : 'bg-white/40 dark:bg-black/20',
                  ].join(' ')}
                >
                  {item.done && <Check className="h-3 w-3" aria-hidden="true" />}
                </button>
                <span
                  className={[
                    'text-xs flex-1 truncate transition-all duration-200',
                    item.done ? 'line-through opacity-55' : '',
                  ].join(' ')}
                >
                  {item.text}
                </span>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    updateObject(
                      obj.id,
                      { items: obj.items.filter((row) => row.id !== item.id) },
                      true,
                    );
                  }}
                  aria-label="Remove item"
                  className="opacity-0 group-hover:opacity-75 hover:opacity-100 cursor-pointer shrink-0"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div
          className="flex items-center gap-1.5 pt-2 border-t border-current/15"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <input
            type="text"
            value={newChecklistText}
            placeholder="Add task..."
            maxLength={140}
            onChange={(e) => setNewChecklistText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddItem();
              }
            }}
            className="flex-1 min-w-0 bg-transparent text-xs placeholder:opacity-55 outline-none"
          />
          <button
            type="button"
            onClick={handleAddItem}
            aria-label="Add checklist item"
            className="h-6 w-6 rounded-[6px] bg-black/10 dark:bg-white/15 flex items-center justify-center cursor-pointer shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  if (obj.type === 'image') {
    const isPolaroid = obj.frameStyle === 'polaroid';
    const isWashi = obj.frameStyle === 'washi';
    return (
      <div
        className={[
          'relative w-full h-full shadow-[var(--shadow-card)] overflow-visible flex flex-col',
          isPolaroid
            ? 'bg-white text-slate-800 p-2.5 pb-8 rounded-[6px]'
            : 'rounded-[14px] overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-hairline)]',
        ].join(' ')}
      >
        {isWashi && (
          <>
            <div
              aria-hidden="true"
              className="absolute -top-2 -left-3 w-12 h-4 bg-[#FBCFE8]/85 border border-black/10 rotate-[-25deg] rounded-[2px] pointer-events-none z-10"
            />
            <div
              aria-hidden="true"
              className="absolute -top-2 -right-3 w-12 h-4 bg-[#A7F3D0]/85 border border-black/10 rotate-[25deg] rounded-[2px] pointer-events-none z-10"
            />
          </>
        )}
        <img
          src={obj.src}
          alt={obj.caption || 'Board image'}
          draggable={false}
          referrerPolicy="no-referrer"
          className={[
            'w-full flex-1 min-h-0 object-cover select-none pointer-events-none',
            isPolaroid ? 'rounded-[3px]' : '',
          ].join(' ')}
        />
        {isPolaroid && (
          <div className="pt-2 px-1" onPointerDown={(e) => isEditing && e.stopPropagation()}>
            {isEditing ? (
              <input
                type="text"
                autoFocus
                value={obj.caption}
                maxLength={80}
                placeholder="Caption..."
                onChange={(e) => updateObject(obj.id, { caption: e.target.value })}
                onBlur={() => setEditingObjectId(null)}
                className="w-full text-center text-xs font-display text-slate-700 bg-transparent outline-none"
              />
            ) : (
              <p className="text-center text-xs font-display text-slate-700 truncate">
                {obj.caption || 'Double-click to caption'}
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  if (obj.type === 'sticker') {
    const def = getStickerById(obj.stickerId);
    return (
      <div className="w-full h-full p-2 rounded-[26px] bg-[var(--bg-surface)] border-4 border-[var(--sticker-border)] shadow-[var(--shadow-sticker)] flex items-center justify-center select-none">
        {def.render()}
      </div>
    );
  }

  if (obj.type === 'shape') {
    return (
      <div className="relative w-full h-full flex items-center justify-center">
        <ShapeSvg kind={obj.shapeKind} fillHex={obj.fillHex} strokeHex={obj.strokeHex} />
        <div className="absolute inset-4 flex items-center justify-center text-center">
          {isEditing ? (
            <input
              type="text"
              autoFocus
              value={obj.label}
              maxLength={60}
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) => updateObject(obj.id, { label: e.target.value })}
              onBlur={() => setEditingObjectId(null)}
              className={[
                'w-full text-center text-xs font-semibold text-slate-900 bg-white/75 rounded-[6px] px-1.5 py-0.5 outline-none',
                FONT_CLASS[obj.font],
              ].join(' ')}
            />
          ) : (
            obj.label && (
              <span
                className={[
                  'text-xs font-semibold text-slate-900 leading-tight break-words select-none',
                  FONT_CLASS[obj.font],
                ].join(' ')}
              >
                {obj.label}
              </span>
            )
          )}
        </div>
      </div>
    );
  }

  if (obj.type === 'frame') {
    return (
      <div
        style={{ backgroundColor: obj.tintHex }}
        className="w-full h-full rounded-[20px] border-2 border-dashed border-[var(--border-hairline)] relative"
      >
        <div className="absolute -top-8 left-1 flex items-center">
          {isEditing ? (
            <input
              type="text"
              autoFocus
              value={obj.title}
              maxLength={60}
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) => updateObject(obj.id, { title: e.target.value })}
              onBlur={() => setEditingObjectId(null)}
              className="px-2.5 py-1 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-display text-xs font-bold text-[var(--text-primary)] outline-none"
            />
          ) : (
            <span className="px-2.5 py-1 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-display text-xs font-bold text-[var(--text-primary)] shadow-xs select-none">
              {obj.title}
            </span>
          )}
        </div>
      </div>
    );
  }

  if (obj.type === 'deadline_card') {
    const swatch = STICKY_SWATCH_META[obj.color];
    const allBoardDeadlines = selectBoardDeadlines(deadlinesById, boardId);
    const totalCount = allBoardDeadlines.length;
    const doneCount = allBoardDeadlines.filter((d) => d.status === 'done').length;
    const upcoming = allBoardDeadlines.filter((d) => d.status !== 'done').slice(0, obj.maxItems || 4);
    const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
    const nowMs = Date.now();

    return (
      <div
        style={{ backgroundColor: swatch.bgVar, color: swatch.inkVar }}
        className={[
          'relative w-full h-full rounded-[16px] p-4 shadow-[var(--shadow-card)] flex flex-col gap-2.5',
          FONT_CLASS[obj.font],
        ].join(' ')}
      >
        {obj.decoration === 'tape' && (
          <div
            aria-hidden="true"
            className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-16 h-5 rounded-[4px] bg-white/55 dark:bg-white/25 backdrop-blur-xs border border-black/10 rotate-[-2deg] pointer-events-none"
          />
        )}
        {obj.decoration === 'pin' && (
          <div
            aria-hidden="true"
            className="absolute -top-2 left-1/2 -translate-x-1/2 h-6 w-6 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] shadow-sm flex items-center justify-center pointer-events-none"
          >
            <Pin className="h-3 w-3" />
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <CalendarClock className="h-4 w-4 shrink-0 opacity-80" aria-hidden="true" />
            {isEditing ? (
              <input
                type="text"
                autoFocus
                value={obj.title}
                maxLength={60}
                onPointerDown={(e) => e.stopPropagation()}
                onChange={(e) => updateObject(obj.id, { title: e.target.value })}
                onBlur={() => setEditingObjectId(null)}
                className="w-full bg-transparent font-display text-sm font-bold outline-none border-b border-current/30"
              />
            ) : (
              <h4 className="font-display text-sm font-bold truncate">{obj.title}</h4>
            )}
          </div>
          <span className="font-mono-tabular text-[11px] font-semibold opacity-75 shrink-0">
            {doneCount}/{totalCount}
          </span>
        </div>

        {/* Done vs total progress bar */}
        <div className="h-1.5 w-full rounded-full bg-black/10 dark:bg-white/15 overflow-hidden">
          <div
            style={{ width: `${pct}%` }}
            className="h-full rounded-full bg-current/65 transition-all duration-300"
          />
        </div>

        {/* Next upcoming deadlines (single source of truth from deadline store) */}
        <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
          {upcoming.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center opacity-75 px-2 py-3">
              <p className="text-xs font-medium">
                {totalCount === 0
                  ? 'No deadlines yet — add one in the Deadlines panel.'
                  : 'All caught up on this board!'}
              </p>
            </div>
          ) : (
            upcoming.map((item) => {
              const countdown = formatDeadlineCountdown(item, nowMs, timezone);
              return (
                <div
                  key={item.id}
                  className="flex items-start gap-2 rounded-[10px] bg-white/45 dark:bg-black/20 px-2.5 py-1.5"
                >
                  <button
                    type="button"
                    aria-label={`Complete "${item.title}"`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => void toggleCompleteDeadline(item.id)}
                    className="mt-0.5 h-4 w-4 rounded-full border border-current/55 bg-white/50 dark:bg-black/25 hover:bg-current/20 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    {item.status === 'done' && <Check className="h-2.5 w-2.5" aria-hidden="true" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold leading-tight truncate">{item.title}</p>
                    <p
                      className={[
                        'text-[10px] font-medium mt-0.5',
                        countdown.tone === 'overdue' ? 'opacity-100 underline decoration-dotted' : 'opacity-75',
                      ].join(' ')}
                    >
                      {countdown.label}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  return null;
}
