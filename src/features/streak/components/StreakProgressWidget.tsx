import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Award, CheckCircle2, Flame, Pause, Settings2, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCanvasStore } from '../../boards/canvasStore.ts';
import { Button, useDesignSystemStore } from '../../design-system/index.ts';
import {
  getPixelArtById,
  PALETTE_PRESET_IDS,
  PALETTE_PRESET_META,
  PIXEL_ART_REGION_COUNT,
} from '../pixelArtData.ts';
import {
  buildActivityDayDocId,
  computeBoardStreakSummary,
  getLocalDateKey,
  HEARTBEAT_INTERVAL_SECONDS,
  IDLE_PAUSE_TIMEOUT_MS,
  normalizeTimezone,
  type ActivityDayRecord,
} from '../streakEngine.ts';
import {
  loadBoardActivityDays,
  persistActivityDay,
  sendStreakHeartbeat,
} from '../streakService.ts';
import { PixelArtCanvas } from './PixelArtCanvas.tsx';

interface StreakProgressWidgetProps {
  onOpenSettings: () => void;
  onOpenCompletionReveal: () => void;
  onTodayActiveSecondsChange: (seconds: number) => void;
}

const CONFETTI_COLORS = ['#1F6F54', '#FF8FA3', '#FDF0A6', '#82A8FF', '#F48FB1'];

export function StreakProgressWidget({
  onOpenSettings,
  onOpenCompletionReveal,
  onTodayActiveSecondsChange,
}: StreakProgressWidgetProps) {
  const prefersReducedMotion = useReducedMotion();
  const pushToast = useDesignSystemStore((s) => s.pushToast);

  const boardId = useCanvasStore((s) => s.boardId);
  const ownerId = useCanvasStore((s) => s.ownerId);
  const dailyGoalMinutes = useCanvasStore((s) => s.dailyGoalMinutes);
  const pendingGoalMinutes = useCanvasStore((s) => s.pendingGoalMinutes);
  const artId = useCanvasStore((s) => s.artId);
  const paletteId = useCanvasStore((s) => s.paletteId);
  const unlockedRegionIds = useCanvasStore((s) => s.unlockedRegionIds);
  const unlockOrder = useCanvasStore((s) => s.unlockOrder);
  const completedAtMs = useCanvasStore((s) => s.completedAtMs);
  const revision = useCanvasStore((s) => s.revision);
  const setBoardArtProgress = useCanvasStore((s) => s.setBoardArtProgress);

  const timezone = useMemo(
    () =>
      normalizeTimezone(
        typeof Intl !== 'undefined'
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : 'UTC',
      ),
    [],
  );

  const [popoverOpen, setPopoverOpen] = useState(false);
  const [activityDays, setActivityDays] = useState<ActivityDayRecord[]>([]);
  const [todaySeconds, setTodaySeconds] = useState(0);
  const [goalMetToday, setGoalMetToday] = useState(false);
  const [todayRegionId, setTodayRegionId] = useState<number | null>(null);
  const [isPausedIdle, setIsPausedIdle] = useState(false);
  const [celebratingRegionId, setCelebratingRegionId] = useState<number | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);

  const interactedSinceLastBeatRef = useRef(false);
  const lastInteractionAtRef = useRef<number>(Date.now());
  const lastBeatIdRef = useRef<string | null>(null);
  const lastBeatAtMsRef = useRef<number | null>(null);
  const currentDateKeyRef = useRef<string>(getLocalDateKey(Date.now(), timezone));
  const todaySecondsRef = useRef(0);
  const goalMetRef = useRef(false);
  const todayRegionRef = useRef<number | null>(null);

  const markInteraction = useCallback(() => {
    interactedSinceLastBeatRef.current = true;
    lastInteractionAtRef.current = Date.now();
    setIsPausedIdle(false);
  }, []);

  // Load persisted activity_days when board opens
  useEffect(() => {
    if (!boardId) return;
    let active = true;
    const today = getLocalDateKey(Date.now(), timezone);
    currentDateKeyRef.current = today;

    void loadBoardActivityDays(ownerId === 'guest' ? null : ownerId, boardId).then(
      (days) => {
        if (!active) return;
        setActivityDays(days);
        const todayDoc = days.find((d) => d.localDate === today);
        const secs = todayDoc?.activeSeconds ?? 0;
        const met = Boolean(todayDoc?.goalMet);
        const reg = todayDoc?.regionUnlockedId ?? null;

        todaySecondsRef.current = secs;
        goalMetRef.current = met;
        todayRegionRef.current = reg;
        lastBeatIdRef.current = todayDoc?.lastBeatId || null;
        lastBeatAtMsRef.current = todayDoc?.lastBeatAtMs || null;

        setTodaySeconds(secs);
        setGoalMetToday(met);
        setTodayRegionId(reg);
        onTodayActiveSecondsChange(secs);
      },
    );

    return () => {
      active = false;
    };
  }, [boardId, onTodayActiveSecondsChange, ownerId, timezone]);

  // Count store mutations (create/move/edit/delete/style/undo) as real work
  useEffect(() => {
    if (revision > 0) {
      markInteraction();
    }
  }, [markInteraction, revision]);

  // Listen to explicit user interactions on the workspace (never idle hover)
  useEffect(() => {
    const onPointerDown = () => markInteraction();
    const onKeyDown = () => markInteraction();
    const onWheel = () => markInteraction();
    const onInput = () => markInteraction();
    const onWorkspaceActivity = () => markInteraction();

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('keydown', onKeyDown, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('input', onInput, { passive: true });
    window.addEventListener('sarlote:workspace-activity', onWorkspaceActivity);

    const idleCheck = window.setInterval(() => {
      if (
        document.visibilityState !== 'visible' ||
        Date.now() - lastInteractionAtRef.current >= IDLE_PAUSE_TIMEOUT_MS
      ) {
        setIsPausedIdle(true);
      }
    }, 5_000);

    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('input', onInput);
      window.removeEventListener('sarlote:workspace-activity', onWorkspaceActivity);
      window.clearInterval(idleCheck);
    };
  }, [markInteraction]);

  // 10s heartbeat loop
  useEffect(() => {
    if (!boardId) return;

    const tick = async () => {
      const store = useCanvasStore.getState();
      if (!store.boardId) return;

      const tabVisible = document.visibilityState === 'visible';
      const nowMs = Date.now();
      const interactionAgeMs = nowMs - lastInteractionAtRef.current;
      const interacted = interactedSinceLastBeatRef.current;
      interactedSinceLastBeatRef.current = false;

      if (!tabVisible || interactionAgeMs >= IDLE_PAUSE_TIMEOUT_MS) {
        setIsPausedIdle(true);
        return;
      }

      if (!interacted) {
        return;
      }

      const beatId = `beat_${nowMs}_${Math.random().toString(36).slice(2, 7)}`;
      const res = await sendStreakHeartbeat({
        ownerId: store.ownerId,
        boardId: store.boardId,
        timezone,
        beatId,
        interactedSinceLastBeat: true,
        tabVisible,
        lastInteractionAgeMs: interactionAgeMs,
        goalMinutes: store.dailyGoalMinutes,
        pendingGoalMinutes: store.pendingGoalMinutes,
        currentDaySeconds: todaySecondsRef.current,
        currentDayGoalMet: goalMetRef.current,
        currentDayRegionUnlockedId: todayRegionRef.current,
        lastBeatId: lastBeatIdRef.current,
        lastBeatAtMs: lastBeatAtMsRef.current,
        previousDateKey: currentDateKeyRef.current,
        unlockedRegionIds: store.unlockedRegionIds,
        unlockOrder: store.unlockOrder,
      });

      currentDateKeyRef.current = res.localDate;
      if (!res.accepted) return;

      lastBeatIdRef.current = beatId;
      lastBeatAtMsRef.current = nowMs;
      todaySecondsRef.current = res.activeSeconds;
      goalMetRef.current = res.goalMet;
      if (res.newlyUnlockedRegionId !== null) {
        todayRegionRef.current = res.newlyUnlockedRegionId;
      }

      setTodaySeconds(res.activeSeconds);
      setGoalMetToday(res.goalMet);
      setTodayRegionId(todayRegionRef.current);
      onTodayActiveSecondsChange(res.activeSeconds);

      if (res.promotedPendingGoal) {
        store.setBoardArtProgress({
          dailyGoalMinutes: res.effectiveGoalMinutes,
          pendingGoalMinutes: res.effectiveGoalMinutes,
        });
      }

      const updatedRecord: ActivityDayRecord = {
        id: buildActivityDayDocId(store.ownerId, store.boardId, res.localDate),
        ownerId: store.ownerId,
        boardId: store.boardId,
        localDate: res.localDate,
        activeSeconds: res.activeSeconds,
        goalMinutes: res.effectiveGoalMinutes,
        goalMet: res.goalMet,
        regionUnlockedId: todayRegionRef.current,
        lastBeatId: beatId,
        lastBeatAtMs: nowMs,
        updatedAtMs: nowMs,
      };

      setActivityDays((prev) => {
        const idx = prev.findIndex((d) => d.localDate === res.localDate);
        if (idx === -1) return [...prev, updatedRecord];
        const copy = [...prev];
        copy[idx] = updatedRecord;
        return copy;
      });

      void persistActivityDay(updatedRecord);

      if (res.newlyMetGoal) {
        const nextCompletedAt = res.completedArtNow
          ? store.completedAtMs ?? nowMs
          : store.completedAtMs;

        store.setBoardArtProgress({
          unlockedRegionIds: res.unlockedRegionIds,
          completedAtMs: nextCompletedAt,
        });

        if (res.newlyUnlockedRegionId !== null) {
          setCelebratingRegionId(res.newlyUnlockedRegionId);
          setShowConfetti(true);
          setPopoverOpen(true);

          window.setTimeout(() => {
            setCelebratingRegionId(null);
            setShowConfetti(false);
          }, 3200);
        }

        if (res.completedArtNow) {
          window.setTimeout(() => {
            onOpenCompletionReveal();
          }, 950);
        } else {
          pushToast({
            tone: 'success',
            title: 'Daily focus goal reached!',
            description: `Piece ${res.unlockedRegionIds.length} of ${PIXEL_ART_REGION_COUNT} colored in.`,
          });
        }
      }
    };

    const timer = window.setInterval(() => {
      void tick();
    }, HEARTBEAT_INTERVAL_SECONDS * 1000);

    return () => window.clearInterval(timer);
  }, [boardId, onOpenCompletionReveal, onTodayActiveSecondsChange, pushToast, timezone]);

  const targetSeconds = dailyGoalMinutes * 60;
  const progressRatio = Math.min(1, todaySeconds / targetSeconds);
  const ringCircumference = 2 * Math.PI * 9;
  const dashOffset = ringCircumference * (1 - progressRatio);
  const doneMin = Math.floor(todaySeconds / 60);

  const todayDateKey = getLocalDateKey(Date.now(), timezone);
  const streakSummary = useMemo(
    () => computeBoardStreakSummary(activityDays, todayDateKey),
    [activityDays, todayDateKey],
  );
  const art = useMemo(() => getPixelArtById(artId), [artId]);
  const isCompleted = unlockedRegionIds.length >= PIXEL_ART_REGION_COUNT || Boolean(completedAtMs);

  return (
    <div className="relative" onPointerDown={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => setPopoverOpen((o) => !o)}
        aria-label="Daily focus progress and pixel art streak"
        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[10px] hover:bg-[var(--bg-subtle)] text-xs text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <circle
            cx="12"
            cy="12"
            r="9"
            fill="none"
            stroke="var(--border-hairline)"
            strokeWidth="2.5"
          />
          <circle
            cx="12"
            cy="12"
            r="9"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.5"
            strokeDasharray={ringCircumference}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            transform="rotate(-90 12 12)"
          />
        </svg>
        <span className="font-mono-tabular text-[11px] font-semibold">
          {goalMetToday ? (
            <span className="text-[var(--accent)]">Goal met</span>
          ) : (
            `${doneMin}/${dailyGoalMinutes}m`
          )}
        </span>
      </button>

      <AnimatePresence>
        {popoverOpen && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
            className="absolute right-0 top-12 z-40 w-80 rounded-[20px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-4 space-y-4 overflow-hidden"
          >
            {/* Celebratory confetti burst */}
            {showConfetti && !prefersReducedMotion && (
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                {Array.from({ length: 18 }).map((_, i) => (
                  <motion.span
                    key={i}
                    initial={{
                      opacity: 1,
                      x: 150,
                      y: 80,
                      scale: 0.6,
                    }}
                    animate={{
                      opacity: 0,
                      x: 150 + Math.cos((i / 18) * Math.PI * 2) * 140,
                      y: 80 + Math.sin((i / 18) * Math.PI * 2) * 120,
                      rotate: 220,
                      scale: 1.1,
                    }}
                    transition={{ duration: 1.3, ease: 'easeOut' }}
                    style={{
                      backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                    }}
                    className="absolute h-2.5 w-2.5 rounded-[2px]"
                  />
                ))}
              </div>
            )}

            {/* Art preview + progress */}
            <div className="flex items-center gap-3.5">
              <div
                className={[
                  'rounded-[16px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-2 shrink-0 transition-transform',
                  celebratingRegionId !== null ? 'scale-105 ring-2 ring-[var(--accent)]' : '',
                ].join(' ')}
              >
                <PixelArtCanvas
                  artId={artId}
                  paletteId={paletteId}
                  unlockedRegionIds={unlockedRegionIds}
                  highlightRegionId={celebratingRegionId}
                  size={84}
                />
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <p className="font-display text-sm font-bold truncate">{art.name}</p>
                  <span className="font-mono-tabular text-xs font-semibold text-[var(--accent)] shrink-0">
                    {unlockedRegionIds.length}/{PIXEL_ART_REGION_COUNT}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                  <Flame className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                  <span className="font-semibold text-[var(--text-primary)]">
                    {streakSummary.currentStreak} day streak
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                  Missed days stay grey. Colored pieces stay forever.
                </p>
              </div>
            </div>

            {/* Today's active time bar */}
            <div className="rounded-[12px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold flex items-center gap-1.5">
                  {goalMetToday ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                      <span>Today&apos;s goal complete!</span>
                    </>
                  ) : isPausedIdle ? (
                    <>
                      <Pause className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                      <span>Paused (idle 60s)</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                      <span>Active study timer</span>
                    </>
                  )}
                </span>
                <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                  {doneMin}m / {dailyGoalMinutes}m
                </span>
              </div>
              <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                <div
                  style={{ width: `${Math.round(progressRatio * 100)}%` }}
                  className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
                />
              </div>
              {pendingGoalMinutes && pendingGoalMinutes !== dailyGoalMinutes && (
                <p className="text-[11px] text-[var(--text-muted)]">
                  Goal updates to {pendingGoalMinutes}m starting tomorrow.
                </p>
              )}
            </div>

            {/* Quick Palette Switcher */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                Art palette (switch anytime)
              </p>
              <div className="flex items-center gap-1.5">
                {PALETTE_PRESET_IDS.map((pid) => {
                  const active = paletteId === pid;
                  const swatch = art.palettes[pid][2];
                  return (
                    <button
                      key={pid}
                      type="button"
                      title={PALETTE_PRESET_META[pid].label}
                      onClick={() => setBoardArtProgress({ paletteId: pid })}
                      className={[
                        'flex-1 h-8 rounded-[8px] border flex items-center justify-center gap-1 text-[10px] font-semibold cursor-pointer',
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                          : 'border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]',
                      ].join(' ')}
                    >
                      <span
                        style={{ backgroundColor: swatch }}
                        className="h-3 w-3 rounded-full border border-black/15 shrink-0"
                      />
                      <span className="truncate">{PALETTE_PRESET_META[pid].label.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 pt-1">
              <Button
                variant="secondary"
                size="sm"
                className="flex-1"
                iconLeft={<Settings2 className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => {
                  setPopoverOpen(false);
                  onOpenSettings();
                }}
              >
                Goal &amp; art
              </Button>
              {isCompleted && (
                <Button
                  variant="primary"
                  size="sm"
                  className="flex-1"
                  iconLeft={<Award className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => {
                    setPopoverOpen(false);
                    onOpenCompletionReveal();
                  }}
                >
                  Poster
                </Button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
