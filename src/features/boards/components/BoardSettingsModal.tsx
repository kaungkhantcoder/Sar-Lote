import { Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Modal } from '../../design-system/index.ts';
import { PixelArtCanvas } from '../../streak/components/PixelArtCanvas.tsx';
import {
  getPixelArtById,
  PALETTE_PRESET_IDS,
  PALETTE_PRESET_META,
  PIXEL_ART_CATALOG,
} from '../../streak/pixelArtData.ts';
import { DAILY_GOAL_OPTIONS, type DailyGoalMinutes } from '../types.ts';

interface BoardSettingsModalProps {
  open: boolean;
  onClose: () => void;
  dailyGoalMinutes: DailyGoalMinutes;
  pendingGoalMinutes?: DailyGoalMinutes;
  todayActiveSeconds: number;
  artId: string;
  paletteId: string;
  unlockedRegionIds: number[];
  onSaveSettings: (patch: {
    dailyGoalMinutes?: DailyGoalMinutes;
    pendingGoalMinutes?: DailyGoalMinutes;
    paletteId: string;
    artId?: string;
  }) => void;
}

export function BoardSettingsModal({
  open,
  onClose,
  dailyGoalMinutes,
  pendingGoalMinutes,
  todayActiveSeconds,
  artId,
  paletteId,
  unlockedRegionIds,
  onSaveSettings,
}: BoardSettingsModalProps) {
  const [selectedGoal, setSelectedGoal] = useState<DailyGoalMinutes>(
    pendingGoalMinutes ?? dailyGoalMinutes,
  );
  const [selectedPalette, setSelectedPalette] = useState<string>(paletteId);
  const [selectedArt, setSelectedArt] = useState<string>(artId);

  useEffect(() => {
    if (open) {
      setSelectedGoal(pendingGoalMinutes ?? dailyGoalMinutes);
      setSelectedPalette(paletteId);
      setSelectedArt(artId);
    }
  }, [artId, dailyGoalMinutes, open, paletteId, pendingGoalMinutes]);

  const artLocked = unlockedRegionIds.length > 0;
  const activeArt = getPixelArtById(selectedArt);

  const handleSave = () => {
    if (selectedGoal !== dailyGoalMinutes) {
      if (todayActiveSeconds > 0) {
        onSaveSettings({
          pendingGoalMinutes: selectedGoal,
          paletteId: selectedPalette,
          artId: artLocked ? undefined : selectedArt,
        });
      } else {
        onSaveSettings({
          dailyGoalMinutes: selectedGoal,
          paletteId: selectedPalette,
          artId: artLocked ? undefined : selectedArt,
        });
      }
    } else {
      onSaveSettings({
        paletteId: selectedPalette,
        artId: artLocked ? undefined : selectedArt,
      });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Board focus & art settings"
      description="Tune your daily focus goal or switch color palettes anytime."
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-5">
        {/* Daily Focus Goal */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[var(--text-muted)]">
              Daily focus goal
            </p>
            {pendingGoalMinutes && pendingGoalMinutes !== dailyGoalMinutes && (
              <span className="font-mono-tabular text-[11px] text-[var(--accent)]">
                Tomorrow: {pendingGoalMinutes}m
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {DAILY_GOAL_OPTIONS.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => setSelectedGoal(mins)}
                className={[
                  'h-11 rounded-[10px] border-2 font-display text-sm font-bold cursor-pointer transition-colors',
                  selectedGoal === mins
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)]',
                ].join(' ')}
              >
                {mins === 60 ? '1 hour' : `${mins} min`}
              </button>
            ))}
          </div>
          {todayActiveSeconds > 0 && selectedGoal !== dailyGoalMinutes && (
            <p className="text-xs text-[var(--text-muted)]">
              Today&apos;s session stays at {dailyGoalMinutes}m; the new {selectedGoal}m goal applies starting tomorrow.
            </p>
          )}
        </div>

        {/* Color Palette */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--text-muted)]">
            Color palette
          </p>
          <div className="flex items-center gap-4">
            <div className="rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-3 shrink-0">
              <PixelArtCanvas
                artId={selectedArt}
                paletteId={selectedPalette}
                unlockedRegionIds={
                  unlockedRegionIds.length > 0 ? unlockedRegionIds : [0, 1, 2, 3, 4]
                }
                size={88}
              />
            </div>
            <div className="flex-1 space-y-1.5">
              {PALETTE_PRESET_IDS.map((pid) => {
                const meta = PALETTE_PRESET_META[pid];
                const colors = activeArt.palettes[pid];
                const active = selectedPalette === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => setSelectedPalette(pid)}
                    className={[
                      'w-full h-9 px-3 rounded-[10px] border flex items-center justify-between text-xs font-semibold cursor-pointer',
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                        : 'border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]',
                    ].join(' ')}
                  >
                    <span>{meta.label}</span>
                    <div className="flex items-center gap-1">
                      {([2, 3, 4, 6] as const).map((idx) => (
                        <span
                          key={idx}
                          style={{ backgroundColor: colors[idx] }}
                          className="h-3.5 w-3.5 rounded-full border border-black/15"
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Pixel Art Selection (locked once 1st region is colored) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[var(--text-muted)]">
              Pixel-art companion
            </p>
            {artLocked && (
              <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Locked after 1st colored day ({unlockedRegionIds.length}/30)
              </span>
            )}
          </div>
          {!artLocked && (
            <div className="grid grid-cols-5 gap-1.5">
              {PIXEL_ART_CATALOG.map((art) => (
                <button
                  key={art.id}
                  type="button"
                  onClick={() => setSelectedArt(art.id)}
                  title={art.name}
                  className={[
                    'p-1.5 rounded-[10px] border flex items-center justify-center cursor-pointer',
                    selectedArt === art.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]',
                  ].join(' ')}
                >
                  <PixelArtCanvas
                    artId={art.id}
                    paletteId={selectedPalette}
                    unlockedRegionIds={[]}
                    bwMode
                    size={40}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSave}>
            Save settings
          </Button>
        </div>
      </div>
    </Modal>
  );
}
