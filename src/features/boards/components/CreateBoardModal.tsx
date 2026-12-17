import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Shuffle, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Button, Modal } from '../../design-system/index.ts';
import { PixelArtCanvas } from '../../streak/components/PixelArtCanvas.tsx';
import {
  PALETTE_PRESET_IDS,
  PALETTE_PRESET_META,
  PIXEL_ART_CATALOG,
  PIXEL_ART_REGION_COUNT,
  type PalettePresetId,
} from '../../streak/pixelArtData.ts';
import { DAILY_GOAL_OPTIONS, type DailyGoalMinutes } from '../types.ts';

export interface CreateBoardWizardResult {
  title: string;
  coverEmoji: string;
  coverColor: string;
  dailyGoalMinutes: DailyGoalMinutes;
  artId: string;
  paletteId: PalettePresetId;
}

interface CreateBoardModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (result: CreateBoardWizardResult) => Promise<void>;
}

const EMOJI_CHOICES = ['', '📚', '🌿', '🍓', '🧠', '✨', '🎯', '☕'] as const;
const COVER_COLORS = ['#C7F5DC', '#FAD2E6', '#FDF0A6', '#C9E8FD', '#E3DAFE', '#FFE5D9'] as const;
const ALL_30_REGIONS = Array.from({ length: PIXEL_ART_REGION_COUNT }, (_, i) => i);

const GOAL_CARD_META: Record<
  DailyGoalMinutes,
  { label: string; badge: string; hint: string }
> = {
  15: {
    label: '15 minutes',
    badge: 'Gentle start',
    hint: 'Light daily habit — easy to keep on busy days.',
  },
  30: {
    label: '30 minutes',
    badge: 'Balanced',
    hint: 'One focused study sprint to move things forward.',
  },
  60: {
    label: '1 hour',
    badge: 'Deep focus',
    hint: 'Dedicated session for big exams or projects.',
  },
};

export function CreateBoardModal({ open, onClose, onSubmit }: CreateBoardModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [title, setTitle] = useState('');
  const [coverEmoji, setCoverEmoji] = useState<string>('📚');
  const [coverColor, setCoverColor] = useState<string>(COVER_COLORS[0]);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState<DailyGoalMinutes>(15);
  const [artId, setArtId] = useState<string>(PIXEL_ART_CATALOG[0].id);
  const [paletteId, setPaletteId] = useState<PalettePresetId>('original');
  const [submitting, setSubmitting] = useState(false);

  const resetState = () => {
    setStep(1);
    setTitle('');
    setCoverEmoji('📚');
    setCoverColor(COVER_COLORS[0]);
    setDailyGoalMinutes(15);
    setArtId(PIXEL_ART_CATALOG[0].id);
    setPaletteId('original');
  };

  const handleClose = () => {
    if (submitting) return;
    resetState();
    onClose();
  };

  const handleSurpriseMe = () => {
    const others = PIXEL_ART_CATALOG.filter((a) => a.id !== artId);
    const pick = others[Math.floor(Math.random() * others.length)] ?? PIXEL_ART_CATALOG[0];
    setArtId(pick.id);
  };

  const handleFinalSubmit = async () => {
    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim() || 'Untitled Study Board',
        coverEmoji,
        coverColor,
        dailyGoalMinutes,
        artId,
        paletteId,
      });
      resetState();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const selectedArt = PIXEL_ART_CATALOG.find((a) => a.id === artId) ?? PIXEL_ART_CATALOG[0];

  const stepTitles: Record<1 | 2 | 3 | 4, string> = {
    1: 'Name your board',
    2: 'Daily focus goal',
    3: 'Pick your pixel-art reward',
    4: 'Pick a color palette',
  };

  const stepDescriptions: Record<1 | 2 | 3 | 4, string> = {
    1: 'Give your new study desk a name, icon, and cover tint.',
    2: 'How long do you want to work on this board each day?',
    3: 'Every goal-met day colors in 1 of 30 pieces of your companion.',
    4: 'Preview how your finished art will look. You can change this palette anytime later.',
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={stepTitles[step]}
      description={stepDescriptions[step]}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5">
        {/* Step Progress Indicator */}
        <div className="flex items-center gap-2" aria-label={`Step ${step} of 4`}>
          {([1, 2, 3, 4] as const).map((s) => (
            <div
              key={s}
              className={[
                'h-2 flex-1 rounded-full transition-colors',
                s <= step ? 'bg-[var(--accent)]' : 'bg-[var(--bg-subtle)]',
              ].join(' ')}
            />
          ))}
          <span className="font-mono-tabular text-xs text-[var(--text-muted)] pl-1">
            {step}/4
          </span>
        </div>

        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step-1"
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -12 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="create-board-title"
                  className="block text-xs font-semibold text-[var(--text-muted)]"
                >
                  Board name
                </label>
                <input
                  id="create-board-title"
                  type="text"
                  autoFocus
                  value={title}
                  maxLength={80}
                  placeholder="e.g. Organic Chemistry Exam"
                  onChange={(e) => setTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      setStep(2);
                    }
                  }}
                  className="w-full h-11 px-3.5 rounded-[12px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[var(--text-muted)]">
                    Cover icon (optional)
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {EMOJI_CHOICES.map((emoji) => (
                      <button
                        key={emoji || 'none'}
                        type="button"
                        onClick={() => setCoverEmoji(emoji)}
                        className={[
                          'h-9 w-9 rounded-[10px] border text-base inline-flex items-center justify-center cursor-pointer transition-all',
                          coverEmoji === emoji
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] scale-105'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)]',
                        ].join(' ')}
                      >
                        {emoji || <span className="text-[10px] text-[var(--text-muted)]">None</span>}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[var(--text-muted)]">
                    Cover accent
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    {COVER_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Cover color ${hex}`}
                        onClick={() => setCoverColor(hex)}
                        style={{ backgroundColor: hex }}
                        className={[
                          'h-8 w-8 rounded-full border border-black/15 cursor-pointer transition-transform',
                          coverColor === hex ? 'ring-2 ring-[var(--accent)] scale-110' : 'hover:scale-105',
                        ].join(' ')}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step-2"
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -12 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              {DAILY_GOAL_OPTIONS.map((mins) => {
                const meta = GOAL_CARD_META[mins];
                const selected = dailyGoalMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDailyGoalMinutes(mins)}
                    className={[
                      'text-left rounded-[16px] border-2 p-4 transition-all cursor-pointer flex flex-col justify-between gap-3 min-h-[144px]',
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)] shadow-sm'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)]',
                    ].join(' ')}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wide opacity-80">
                        {meta.badge}
                      </span>
                      <span
                        className={[
                          'h-5 w-5 rounded-full flex items-center justify-center border',
                          selected
                            ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                            : 'border-[var(--border-hairline)]',
                        ].join(' ')}
                      >
                        {selected && <Check className="h-3 w-3" aria-hidden="true" />}
                      </span>
                    </div>
                    <div>
                      <p className="font-display text-xl font-bold">{meta.label}</p>
                      <p className="text-xs opacity-80 mt-1 leading-relaxed">{meta.hint}</p>
                    </div>
                  </button>
                );
              })}
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step-3"
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -12 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
              className="space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-[var(--text-muted)]">
                  Shown in black &amp; white until you earn your daily colors.
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  iconLeft={<Shuffle className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={handleSurpriseMe}
                >
                  Surprise me
                </Button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
                {PIXEL_ART_CATALOG.map((art) => {
                  const selected = artId === art.id;
                  return (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => setArtId(art.id)}
                      className={[
                        'rounded-[14px] border-2 p-2.5 flex flex-col items-center gap-1.5 cursor-pointer transition-all',
                        selected
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)]',
                      ].join(' ')}
                    >
                      <PixelArtCanvas
                        artId={art.id}
                        paletteId="original"
                        unlockedRegionIds={[]}
                        bwMode
                        size={72}
                      />
                      <span className="font-display text-xs font-bold truncate max-w-full">
                        {art.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {step === 4 && (
            <motion.div
              key="step-4"
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -12 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
              className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-5 items-center"
            >
              <div className="rounded-[18px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-4 flex flex-col items-center justify-center gap-2">
                <PixelArtCanvas
                  artId={selectedArt.id}
                  paletteId={paletteId}
                  unlockedRegionIds={ALL_30_REGIONS}
                  size={144}
                />
                <p className="font-display text-sm font-bold">{selectedArt.name}</p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Completed preview · 30 days
                </p>
              </div>

              <div className="space-y-2">
                {PALETTE_PRESET_IDS.map((pid) => {
                  const meta = PALETTE_PRESET_META[pid];
                  const colors = selectedArt.palettes[pid];
                  const selected = paletteId === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => setPaletteId(pid)}
                      className={[
                        'w-full rounded-[12px] border-2 px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-all',
                        selected
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)]',
                      ].join(' ')}
                    >
                      <span className="font-display text-sm font-bold">{meta.label}</span>
                      <div className="flex items-center gap-1.5">
                        {([2, 3, 4, 6] as const).map((idx) => (
                          <span
                            key={idx}
                            style={{ backgroundColor: colors[idx] }}
                            className="h-5 w-5 rounded-full border border-black/15"
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Footer Controls */}
        <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
          <div>
            {step > 1 ? (
              <Button
                variant="ghost"
                iconLeft={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
                onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
              >
                Back
              </Button>
            ) : (
              <Button variant="ghost" onClick={handleClose}>
                Cancel
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step < 4 ? (
              <Button
                variant="primary"
                iconRight={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
                onClick={() => setStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : s))}
              >
                Continue
              </Button>
            ) : (
              <Button
                variant="primary"
                loading={submitting}
                iconLeft={<Sparkles className="h-4 w-4" aria-hidden="true" />}
                onClick={() => void handleFinalSubmit()}
              >
                Create board
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
