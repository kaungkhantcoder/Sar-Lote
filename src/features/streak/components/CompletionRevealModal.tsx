import { motion, useReducedMotion } from 'framer-motion';
import { Download, Printer, Share2, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MotivationTextSchema, type BoardRecord } from '../../boards/types.ts';
import { Button, Modal, useDesignSystemStore } from '../../design-system/index.ts';
import { downloadPosterPng, shareOrDownloadStory } from '../exportPoster.ts';
import { getPixelArtById, PIXEL_ART_REGION_COUNT } from '../pixelArtData.ts';
import { PixelArtCanvas } from './PixelArtCanvas.tsx';

interface CompletionRevealModalProps {
  open: boolean;
  onClose: () => void;
  board: Pick<
    BoardRecord,
    | 'id'
    | 'title'
    | 'themeId'
    | 'artId'
    | 'paletteId'
    | 'unlockedRegionIds'
    | 'completedAtMs'
    | 'motivationText'
  >;
  onSaveMotivation: (motivationText: string) => void;
  onRequestPrint: () => void;
}

const SUGGESTION_CHIPS = [
  'One tiny step every single day.',
  'Consistency beat perfection.',
  'Look what 30 focused days built!',
] as const;

export function CompletionRevealModal({
  open,
  onClose,
  board,
  onSaveMotivation,
  onRequestPrint,
}: CompletionRevealModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const pushToast = useDesignSystemStore((s) => s.pushToast);

  const [motivationDraft, setMotivationDraft] = useState(board.motivationText ?? '');
  const [exporting, setExporting] = useState<'png' | 'story' | null>(null);
  const [sweepDone, setSweepDone] = useState(false);

  useEffect(() => {
    if (open) {
      setMotivationDraft(board.motivationText ?? '');
      if (prefersReducedMotion) {
        setSweepDone(true);
      } else {
        setSweepDone(false);
        const timer = window.setTimeout(() => setSweepDone(true), 650);
        return () => window.clearTimeout(timer);
      }
    }
  }, [board.motivationText, open, prefersReducedMotion]);

  const art = getPixelArtById(board.artId);
  const completedDate = new Date(board.completedAtMs ?? Date.now()).toLocaleDateString(
    'en-US',
    { month: 'short', day: 'numeric', year: 'numeric' },
  );

  const handleMotivationChange = (val: string) => {
    const trimmed = val.slice(0, 140);
    setMotivationDraft(trimmed);
    const parsed = MotivationTextSchema.safeParse(trimmed);
    if (parsed.success) {
      onSaveMotivation(parsed.data);
    }
  };

  const handleDownloadPng = async () => {
    setExporting('png');
    try {
      await downloadPosterPng({
        ...board,
        motivationText: motivationDraft.trim(),
      });
      pushToast({ tone: 'success', title: 'Poster PNG downloaded' });
    } catch {
      pushToast({ tone: 'error', title: 'Could not export PNG poster' });
    } finally {
      setExporting(null);
    }
  };

  const handleShareStory = async () => {
    setExporting('story');
    try {
      const outcome = await shareOrDownloadStory({
        ...board,
        motivationText: motivationDraft.trim(),
      });
      pushToast({
        tone: 'success',
        title: outcome === 'shared' ? 'Story shared!' : '9:16 Story image saved',
      });
    } catch {
      pushToast({ tone: 'error', title: 'Could not create Story image' });
    } finally {
      setExporting(null);
    }
  };

  const allRegions = Array.from({ length: PIXEL_ART_REGION_COUNT }, (_, i) => i);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="You did it!"
      description={`30 of 30 daily focus goals reached on "${board.title}".`}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5">
        {/* Reveal Artwork Card */}
        <div className="relative rounded-[20px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-6 flex flex-col items-center gap-3 overflow-hidden">
          <motion.div
            initial={prefersReducedMotion ? false : { scale: 0.88, filter: 'grayscale(1)' }}
            animate={{ scale: 1, filter: 'grayscale(0)' }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.75, ease: [0.16, 1, 0.3, 1] }}
            className="relative"
          >
            <PixelArtCanvas
              artId={board.artId}
              paletteId={board.paletteId}
              unlockedRegionIds={allRegions}
              size={192}
            />
            {!sweepDone && !prefersReducedMotion && (
              <motion.div
                initial={{ x: '-110%' }}
                animate={{ x: '130%' }}
                transition={{ duration: 0.7, ease: 'easeInOut' }}
                className="pointer-events-none absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/70 to-transparent skew-x-[-18deg]"
              />
            )}
          </motion.div>

          <div className="text-center">
            <p className="font-display text-lg font-bold flex items-center justify-center gap-1.5">
              <Sparkles className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>{art.name}</span>
            </p>
            <p className="font-mono-tabular text-xs text-[var(--text-muted)]">
              Completed {completedDate}
            </p>
          </div>
        </div>

        {/* Motivation Input + 3 Tappable Chips */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label
              htmlFor="completion-motivation-input"
              className="font-semibold text-[var(--text-muted)]"
            >
              Write your motivation
            </label>
            <span className="font-mono-tabular text-[var(--text-muted)]">
              {motivationDraft.length}/140
            </span>
          </div>
          <input
            id="completion-motivation-input"
            type="text"
            value={motivationDraft}
            maxLength={140}
            placeholder="Write a note to remember this streak..."
            onChange={(e) => handleMotivationChange(e.target.value)}
            className="w-full h-11 px-3.5 rounded-[12px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
          />
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTION_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => handleMotivationChange(chip)}
                className="px-2.5 py-1 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] text-xs text-[var(--text-primary)] cursor-pointer transition-colors"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        {/* Print / Download PNG / Share as Story */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[var(--border-hairline)]">
          <Button
            variant="secondary"
            iconLeft={<Printer className="h-4 w-4" aria-hidden="true" />}
            onClick={onRequestPrint}
          >
            Print
          </Button>
          <Button
            variant="secondary"
            loading={exporting === 'png'}
            iconLeft={<Download className="h-4 w-4" aria-hidden="true" />}
            onClick={() => void handleDownloadPng()}
          >
            Download PNG
          </Button>
          <Button
            variant="primary"
            loading={exporting === 'story'}
            iconLeft={<Share2 className="h-4 w-4" aria-hidden="true" />}
            onClick={() => void handleShareStory()}
          >
            Share as Story
          </Button>
        </div>
      </div>
    </Modal>
  );
}
