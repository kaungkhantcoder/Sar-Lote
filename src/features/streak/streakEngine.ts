import type { DailyGoalMinutes } from '../boards/types.ts';
import { PIXEL_ART_REGION_COUNT } from './pixelArtData.ts';

export const HEARTBEAT_INTERVAL_SECONDS = 10;
export const MAX_HEARTBEAT_DELTA_SECONDS = 10;
export const MIN_HEARTBEAT_SPACING_MS = 8_000;
export const IDLE_PAUSE_TIMEOUT_MS = 60_000;

export interface ActivityDayRecord {
  id: string;
  ownerId: string;
  boardId: string;
  localDate: string; // YYYY-MM-DD
  activeSeconds: number;
  goalMinutes: DailyGoalMinutes;
  goalMet: boolean;
  regionUnlockedId: number | null;
  lastBeatId: string;
  lastBeatAtMs: number;
  updatedAtMs: number;
}

export interface HeartbeatEvaluationInput {
  boardId: string;
  timezone: string;
  beatId: string;
  serverNowMs: number;
  interactedSinceLastBeat: boolean;
  tabVisible: boolean;
  lastInteractionAgeMs: number;
  goalMinutes: DailyGoalMinutes;
  pendingGoalMinutes?: DailyGoalMinutes;
  currentDaySeconds: number;
  currentDayGoalMet: boolean;
  currentDayRegionUnlockedId: number | null;
  lastBeatId: string | null;
  lastBeatAtMs: number | null;
  previousDateKey?: string | null;
  unlockedRegionIds: number[];
  unlockOrder: number[];
}

export interface HeartbeatEvaluationResult {
  localDate: string;
  rolledOverDay: boolean;
  effectiveGoalMinutes: DailyGoalMinutes;
  promotedPendingGoal: boolean;
  accepted: boolean;
  duplicate: boolean;
  pausedReason: 'background_tab' | 'idle' | 'no_interaction' | 'duplicate' | null;
  deltaSeconds: number;
  activeSeconds: number;
  goalMet: boolean;
  newlyMetGoal: boolean;
  newlyUnlockedRegionId: number | null;
  unlockedRegionIds: number[];
  completedArtNow: boolean;
}

export function normalizeTimezone(tz: string): string {
  try {
    Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
    return tz;
  } catch {
    return 'UTC';
  }
}

export function getLocalDateKey(nowMs: number, timezone: string): string {
  const safeTz = normalizeTimezone(timezone);
  const formatted = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(nowMs));
  // en-CA formats YYYY-MM-DD
  return formatted;
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const match = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return dateKey;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildActivityDayDocId(
  ownerId: string,
  boardId: string,
  localDate: string,
): string {
  return `${ownerId}_${boardId}_${localDate}`;
}

export function pickNextRegionToUnlock(
  unlockedRegionIds: number[],
  unlockOrder: number[],
): number | null {
  const unlockedSet = new Set(unlockedRegionIds);
  const order =
    unlockOrder.length === PIXEL_ART_REGION_COUNT
      ? unlockOrder
      : Array.from({ length: PIXEL_ART_REGION_COUNT }, (_, i) => i);

  for (const rid of order) {
    if (!unlockedSet.has(rid)) {
      return rid;
    }
  }
  return null;
}

/**
 * Authoritative heartbeat evaluator shared by Express (/api/streak/heartbeat)
 * and unit tests. Enforces:
 * - background tab exclusion
 * - 60s idle pause
 * - duplicate beat rejection (same beatId or < 8s spacing)
 * - +10s max delta per beat
 * - midnight rollover & pending goal promotion
 * - idempotent single region unlock per board per day
 */
export function evaluateHeartbeat(
  input: HeartbeatEvaluationInput,
): HeartbeatEvaluationResult {
  const localDate = getLocalDateKey(input.serverNowMs, input.timezone);
  const rolledOverDay =
    Boolean(input.previousDateKey) && input.previousDateKey !== localDate;

  let baseSeconds = rolledOverDay ? 0 : Math.max(0, Math.floor(input.currentDaySeconds));
  let baseGoalMet = rolledOverDay ? false : input.currentDayGoalMet;
  let baseRegionUnlockedId = rolledOverDay ? null : input.currentDayRegionUnlockedId;

  const promotedPendingGoal =
    Boolean(input.pendingGoalMinutes) &&
    input.pendingGoalMinutes !== input.goalMinutes &&
    (rolledOverDay || baseSeconds === 0);

  const effectiveGoalMinutes: DailyGoalMinutes = promotedPendingGoal
    ? input.pendingGoalMinutes!
    : input.goalMinutes;

  if (!input.tabVisible) {
    return {
      localDate,
      rolledOverDay,
      effectiveGoalMinutes,
      promotedPendingGoal,
      accepted: false,
      duplicate: false,
      pausedReason: 'background_tab',
      deltaSeconds: 0,
      activeSeconds: baseSeconds,
      goalMet: baseGoalMet,
      newlyMetGoal: false,
      newlyUnlockedRegionId: null,
      unlockedRegionIds: [...input.unlockedRegionIds],
      completedArtNow: false,
    };
  }

  if (input.lastInteractionAgeMs >= IDLE_PAUSE_TIMEOUT_MS) {
    return {
      localDate,
      rolledOverDay,
      effectiveGoalMinutes,
      promotedPendingGoal,
      accepted: false,
      duplicate: false,
      pausedReason: 'idle',
      deltaSeconds: 0,
      activeSeconds: baseSeconds,
      goalMet: baseGoalMet,
      newlyMetGoal: false,
      newlyUnlockedRegionId: null,
      unlockedRegionIds: [...input.unlockedRegionIds],
      completedArtNow: false,
    };
  }

  if (!input.interactedSinceLastBeat) {
    return {
      localDate,
      rolledOverDay,
      effectiveGoalMinutes,
      promotedPendingGoal,
      accepted: false,
      duplicate: false,
      pausedReason: 'no_interaction',
      deltaSeconds: 0,
      activeSeconds: baseSeconds,
      goalMet: baseGoalMet,
      newlyMetGoal: false,
      newlyUnlockedRegionId: null,
      unlockedRegionIds: [...input.unlockedRegionIds],
      completedArtNow: false,
    };
  }

  const sameBeatId = Boolean(input.lastBeatId && input.lastBeatId === input.beatId);
  const tooClose =
    !rolledOverDay &&
    input.lastBeatAtMs !== null &&
    input.serverNowMs - input.lastBeatAtMs < MIN_HEARTBEAT_SPACING_MS;

  if (sameBeatId || tooClose) {
    return {
      localDate,
      rolledOverDay,
      effectiveGoalMinutes,
      promotedPendingGoal,
      accepted: false,
      duplicate: true,
      pausedReason: 'duplicate',
      deltaSeconds: 0,
      activeSeconds: baseSeconds,
      goalMet: baseGoalMet,
      newlyMetGoal: false,
      newlyUnlockedRegionId: null,
      unlockedRegionIds: [...input.unlockedRegionIds],
      completedArtNow: false,
    };
  }

  // Server caps active seconds per heartbeat strictly at <= 10s
  let deltaSeconds = MAX_HEARTBEAT_DELTA_SECONDS;
  if (!rolledOverDay && input.lastBeatAtMs !== null) {
    const elapsedSeconds = Math.floor(
      Math.max(0, input.serverNowMs - input.lastBeatAtMs) / 1000,
    );
    deltaSeconds = Math.min(MAX_HEARTBEAT_DELTA_SECONDS, Math.max(1, elapsedSeconds));
  }

  const nextActiveSeconds = Math.min(86_400, baseSeconds + deltaSeconds);
  const targetSeconds = effectiveGoalMinutes * 60;
  const reachedGoal = nextActiveSeconds >= targetSeconds;

  let newlyMetGoal = false;
  let newlyUnlockedRegionId: number | null = null;
  let nextUnlocked = [...input.unlockedRegionIds];
  let nextGoalMet = baseGoalMet;

  if (reachedGoal && !baseGoalMet) {
    nextGoalMet = true;
    newlyMetGoal = true;
    if (baseRegionUnlockedId === null) {
      const candidate = pickNextRegionToUnlock(nextUnlocked, input.unlockOrder);
      if (candidate !== null) {
        newlyUnlockedRegionId = candidate;
        nextUnlocked = [...nextUnlocked, candidate];
      }
    }
  }

  const completedArtNow =
    newlyUnlockedRegionId !== null && nextUnlocked.length >= PIXEL_ART_REGION_COUNT;

  return {
    localDate,
    rolledOverDay,
    effectiveGoalMinutes,
    promotedPendingGoal,
    accepted: true,
    duplicate: false,
    pausedReason: null,
    deltaSeconds,
    activeSeconds: nextActiveSeconds,
    goalMet: nextGoalMet,
    newlyMetGoal,
    newlyUnlockedRegionId,
    unlockedRegionIds: nextUnlocked,
    completedArtNow,
  };
}

export interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
  totalColoredDays: number;
}

/**
 * Gentle streak summary:
 * - Current streak counts consecutive goal-met days ending today (or yesterday if today is still in progress).
 * - Missed days (>1 day gap) reset currentStreak to 0, while totalColoredDays & pixel art regions NEVER reset.
 */
export function computeBoardStreakSummary(
  days: Array<Pick<ActivityDayRecord, 'localDate' | 'goalMet'>>,
  todayDateKey: string,
): StreakSummary {
  const metDates = Array.from(
    new Set(days.filter((d) => d.goalMet).map((d) => d.localDate)),
  ).sort();

  const totalColoredDays = metDates.length;
  if (metDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0, totalColoredDays: 0 };
  }

  const metSet = new Set(metDates);
  const yesterdayKey = addDaysToDateKey(todayDateKey, -1);

  let currentStreak = 0;
  let cursor = metSet.has(todayDateKey)
    ? todayDateKey
    : metSet.has(yesterdayKey)
      ? yesterdayKey
      : null;

  while (cursor && metSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDaysToDateKey(cursor, -1);
  }

  let longestStreak = 0;
  let run = 0;
  let prev: string | null = null;
  for (const dateKey of metDates) {
    if (prev && addDaysToDateKey(prev, 1) === dateKey) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prev = dateKey;
  }

  return {
    currentStreak,
    longestStreak,
    totalColoredDays,
  };
}
