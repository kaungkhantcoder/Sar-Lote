import { motion, useReducedMotion } from 'framer-motion';
import { Pin } from 'lucide-react';
import { STICKY_COLORS, type StickyColor } from '../../../lib/schemas.ts';
import { STICKY_SWATCH_META } from '../tokens.ts';

export interface StickyNoteProps {
  title: string;
  body: string;
  color: StickyColor;
  tilted?: boolean;
  pinned?: boolean;
  editable?: boolean;
  onTitleChange?: (nextTitle: string) => void;
  onBodyChange?: (nextBody: string) => void;
  onColorChange?: (nextColor: StickyColor) => void;
  onTogglePin?: () => void;
  className?: string;
}

export function StickyNote({
  title,
  body,
  color,
  tilted = false,
  pinned = false,
  editable = true,
  onTitleChange,
  onBodyChange,
  onColorChange,
  onTogglePin,
  className = '',
}: StickyNoteProps) {
  const prefersReducedMotion = useReducedMotion();
  const swatch = STICKY_SWATCH_META[color];
  const baseRotation = tilted && !prefersReducedMotion ? -1.5 : 0;

  return (
    <motion.article
      initial={false}
      animate={{ rotate: baseRotation }}
      whileHover={prefersReducedMotion ? undefined : { rotate: 0, y: -2 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      style={{
        backgroundColor: swatch.bgVar,
        color: swatch.inkVar,
      }}
      className={[
        'rounded-[14px] p-5 shadow-[var(--shadow-card)] flex flex-col justify-between gap-4 min-h-[210px]',
        className,
      ].join(' ')}
    >
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          {editable && onTitleChange ? (
            <input
              type="text"
              value={title}
              maxLength={80}
              aria-label="Sticky note title"
              onChange={(event) => onTitleChange(event.target.value)}
              className="w-full bg-transparent font-display text-lg font-bold tracking-tight placeholder:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current rounded-[6px]"
            />
          ) : (
            <h4 className="font-display text-lg font-bold tracking-tight">{title}</h4>
          )}

          {onTogglePin && (
            <button
              type="button"
              onClick={onTogglePin}
              aria-pressed={pinned}
              aria-label={pinned ? 'Unpin sticky note' : 'Pin sticky note'}
              className={[
                'min-h-8 min-w-8 inline-flex items-center justify-center rounded-[8px] transition-opacity cursor-pointer shrink-0',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current',
                pinned ? 'opacity-100 bg-black/10 dark:bg-white/15' : 'opacity-60 hover:opacity-100',
              ].join(' ')}
            >
              <Pin className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {editable && onBodyChange ? (
          <textarea
            value={body}
            maxLength={400}
            rows={4}
            aria-label="Sticky note text"
            onChange={(event) => onBodyChange(event.target.value)}
            className="w-full resize-none bg-transparent text-sm leading-relaxed placeholder:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current rounded-[6px]"
          />
        ) : (
          <p className="text-sm leading-relaxed opacity-90 whitespace-pre-wrap">{body}</p>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 pt-2 border-t border-current/15">
        <span className="text-xs font-medium opacity-75">
          {pinned ? 'Pinned note' : 'Desk note'} · {swatch.label}
        </span>

        {onColorChange && (
          <div className="flex items-center gap-1.5" role="group" aria-label="Sticky note color">
            {STICKY_COLORS.map((swatchKey) => {
              const item = STICKY_SWATCH_META[swatchKey];
              const isSelected = swatchKey === color;
              return (
                <button
                  key={swatchKey}
                  type="button"
                  onClick={() => onColorChange(swatchKey)}
                  aria-label={`Set sticky note color to ${item.label}`}
                  aria-pressed={isSelected}
                  style={{ backgroundColor: item.dotHex }}
                  className={[
                    'h-5 w-5 rounded-full cursor-pointer transition-transform border border-black/15',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current',
                    isSelected ? 'scale-115 ring-2 ring-current/70' : 'hover:scale-105 opacity-85',
                  ].join(' ')}
                />
              );
            })}
          </div>
        )}
      </div>
    </motion.article>
  );
}
