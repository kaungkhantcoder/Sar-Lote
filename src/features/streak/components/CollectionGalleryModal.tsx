import { Award, Download, Printer, Share2 } from 'lucide-react';
import { useState } from 'react';
import type { BoardRecord } from '../../boards/types.ts';
import { Button, Modal, useDesignSystemStore } from '../../design-system/index.ts';
import { downloadPosterPng, shareOrDownloadStory } from '../exportPoster.ts';
import { getPixelArtById, PIXEL_ART_REGION_COUNT } from '../pixelArtData.ts';
import { PixelArtCanvas } from './PixelArtCanvas.tsx';

interface CollectionGalleryModalProps {
  open: boolean;
  onClose: () => void;
  boards: BoardRecord[];
  onPrintBoard: (board: BoardRecord) => void;
}

const ALL_30_REGIONS = Array.from({ length: PIXEL_ART_REGION_COUNT }, (_, i) => i);

export function CollectionGalleryContent({
  boards,
  onPrintBoard,
}: {
  boards: BoardRecord[];
  onPrintBoard: (board: BoardRecord) => void;
}) {
  const pushToast = useDesignSystemStore((s) => s.pushToast);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const completedBoards = boards.filter(
    (b) => b.unlockedRegionIds.length >= PIXEL_ART_REGION_COUNT || Boolean(b.completedAtMs),
  );

  const handleDownload = async (board: BoardRecord) => {
    setBusyKey(`${board.id}-png`);
    try {
      await downloadPosterPng(board);
      pushToast({ tone: 'success', title: `Downloaded ${board.title} poster` });
    } catch {
      pushToast({ tone: 'error', title: 'Could not export poster' });
    } finally {
      setBusyKey(null);
    }
  };

  const handleShare = async (board: BoardRecord) => {
    setBusyKey(`${board.id}-story`);
    try {
      const outcome = await shareOrDownloadStory(board);
      pushToast({
        tone: 'success',
        title: outcome === 'shared' ? 'Story shared!' : 'Story image downloaded',
      });
    } catch {
      pushToast({ tone: 'error', title: 'Could not share Story image' });
    } finally {
      setBusyKey(null);
    }
  };

  if (completedBoards.length === 0) {
    return (
      <div className="rounded-[18px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-8 text-center space-y-2">
        <div className="mx-auto h-12 w-12 rounded-full bg-[var(--accent-soft)] text-[var(--accent-soft-ink)] flex items-center justify-center">
          <Award className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="font-display text-base font-bold">No completed posters yet</p>
        <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto leading-relaxed">
          Meet your daily focus goal on any board for 30 days to finish its pixel art and unlock printable posters here.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {completedBoards.map((board) => {
        const art = getPixelArtById(board.artId);
        const dateLabel = new Date(board.completedAtMs ?? board.updatedAtMs).toLocaleDateString(
          'en-US',
          {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          },
        );

        return (
          <article
            key={board.id}
            className="rounded-[18px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-4 flex flex-col justify-between gap-3"
          >
            <div className="flex items-start gap-3.5">
              <div className="rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-2 shrink-0">
                <PixelArtCanvas
                  artId={board.artId}
                  paletteId={board.paletteId}
                  unlockedRegionIds={ALL_30_REGIONS}
                  size={96}
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <h3 className="font-display text-base font-bold truncate">{board.title}</h3>
                <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                  {art.name} · {dateLabel}
                </p>
                {board.motivationText && (
                  <p className="text-xs italic text-[var(--accent)] line-clamp-2 pt-1">
                    &ldquo;{board.motivationText}&rdquo;
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 pt-2 border-t border-[var(--border-hairline)]">
              <Button
                variant="secondary"
                size="sm"
                className="flex-1"
                iconLeft={<Printer className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => onPrintBoard(board)}
              >
                Print
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="flex-1"
                loading={busyKey === `${board.id}-png`}
                iconLeft={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => void handleDownload(board)}
              >
                PNG
              </Button>
              <Button
                variant="primary"
                size="sm"
                className="flex-1"
                loading={busyKey === `${board.id}-story`}
                iconLeft={<Share2 className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => void handleShare(board)}
              >
                Story
              </Button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function CollectionGalleryModal({
  open,
  onClose,
  boards,
  onPrintBoard,
}: CollectionGalleryModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pixel Art Collection"
      description="Every board where you finished all 30 daily focus goals is preserved here."
      maxWidthClass="max-w-3xl"
    >
      <div className="max-h-[65vh] overflow-y-auto pr-1">
        <CollectionGalleryContent boards={boards} onPrintBoard={onPrintBoard} />
      </div>
    </Modal>
  );
}
