import { addDaysToDateKey, getLocalDateKey, normalizeTimezone } from '../streak/streakEngine.ts';
import type { DeadlineRecord } from './types.ts';

export type BoardDeadlineGroup = 'overdue' | 'today' | 'this_week' | 'later' | 'done';
export type UpcomingDeadlineGroup =
  | 'overdue'
  | 'today'
  | 'tomorrow'
  | 'this_week'
  | 'later'
  | 'done';

export type DeadlineTone = 'done' | 'calm' | 'soon' | 'overdue';

function dateKeyToEpochDays(dateKey: string): number {
  const m = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return 0;
  return Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86_400_000);
}

/**
 * Converts a local YYYY-MM-DD and optional HH:mm string in `timezone` into an epoch ms timestamp.
 * If no time is given (`hasTime === false`), defaults to 23:59:59 local time so it becomes overdue
 * only after midnight in the user's timezone.
 */
export function localDateTimeToEpochMs(
  dateStr: string,
  timeStr: string | null,
  timezone: string,
): number {
  const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return Date.now();
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  let hour = 23;
  let minute = 59;
  let second = 59;
  if (timeStr) {
    const tm = timeStr.match(/^(\d{2}):(\d{2})$/);
    if (tm) {
      hour = Number(tm[1]);
      minute = Number(tm[2]);
      second = 0;
    }
  }

  const safeTz = normalizeTimezone(timezone);
  // Compute UTC guess and refine by comparing formatted parts in `safeTz`
  const targetUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  let guess = targetUtc;
  for (let i = 0; i < 2; i += 1) {
    const parts = fmt.formatToParts(new Date(guess));
    const getPart = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value ?? '0');
    const renderedHour = getPart('hour') === 24 ? 0 : getPart('hour');
    const renderedUtc = Date.UTC(
      getPart('year'),
      getPart('month') - 1,
      getPart('day'),
      renderedHour,
      getPart('minute'),
      getPart('second'),
    );
    const diff = targetUtc - renderedUtc;
    if (diff === 0) break;
    guess += diff;
  }
  return guess;
}

export function epochMsToLocalInputs(
  dueAt: number,
  hasTime: boolean,
  timezone: string,
): { dateStr: string; timeStr: string } {
  const safeTz = normalizeTimezone(timezone);
  const dateStr = getLocalDateKey(dueAt, safeTz);
  if (!hasTime) return { dateStr, timeStr: '' };
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: safeTz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(dueAt));
  const hh = parts.find((p) => p.type === 'hour')?.value ?? '09';
  const mm = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return { dateStr, timeStr: `${hh === '24' ? '00' : hh}:${mm}` };
}

export function isDeadlineOverdue(
  deadline: Pick<DeadlineRecord, 'dueAt' | 'hasTime' | 'status'>,
  nowMs: number,
  timezone: string,
): boolean {
  if (deadline.status === 'done') return false;
  const safeTz = normalizeTimezone(timezone);
  if (deadline.hasTime) {
    return nowMs > deadline.dueAt;
  }
  const todayKey = getLocalDateKey(nowMs, safeTz);
  const dueKey = getLocalDateKey(deadline.dueAt, safeTz);
  return todayKey > dueKey;
}

export function classifyDeadlineForBoard(
  deadline: Pick<DeadlineRecord, 'dueAt' | 'hasTime' | 'status'>,
  nowMs: number,
  timezone: string,
): BoardDeadlineGroup {
  if (deadline.status === 'done') return 'done';
  if (isDeadlineOverdue(deadline, nowMs, timezone)) return 'overdue';

  const safeTz = normalizeTimezone(timezone);
  const todayKey = getLocalDateKey(nowMs, safeTz);
  const dueKey = getLocalDateKey(deadline.dueAt, safeTz);
  const weekEndKey = addDaysToDateKey(todayKey, 7);

  if (dueKey === todayKey) return 'today';
  if (dueKey <= weekEndKey) return 'this_week';
  return 'later';
}

export function classifyDeadlineForUpcoming(
  deadline: Pick<DeadlineRecord, 'dueAt' | 'hasTime' | 'status'>,
  nowMs: number,
  timezone: string,
): UpcomingDeadlineGroup {
  if (deadline.status === 'done') return 'done';
  if (isDeadlineOverdue(deadline, nowMs, timezone)) return 'overdue';

  const safeTz = normalizeTimezone(timezone);
  const todayKey = getLocalDateKey(nowMs, safeTz);
  const tomorrowKey = addDaysToDateKey(todayKey, 1);
  const weekEndKey = addDaysToDateKey(todayKey, 7);
  const dueKey = getLocalDateKey(deadline.dueAt, safeTz);

  if (dueKey === todayKey) return 'today';
  if (dueKey === tomorrowKey) return 'tomorrow';
  if (dueKey <= weekEndKey) return 'this_week';
  return 'later';
}

export function formatDeadlineCountdown(
  deadline: Pick<DeadlineRecord, 'dueAt' | 'hasTime' | 'status'>,
  nowMs: number,
  timezone: string,
): { label: string; tone: DeadlineTone; shortBadge: string } {
  const safeTz = normalizeTimezone(timezone);
  const todayKey = getLocalDateKey(nowMs, safeTz);
  const dueKey = getLocalDateKey(deadline.dueAt, safeTz);
  const dayDiff = dateKeyToEpochDays(dueKey) - dateKeyToEpochDays(todayKey);

  const timeLabel = deadline.hasTime
    ? new Intl.DateTimeFormat('en-US', {
        timeZone: safeTz,
        hour: 'numeric',
        minute: '2-digit',
      }).format(new Date(deadline.dueAt))
    : '';

  const shortDate = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    month: 'short',
    day: 'numeric',
  }).format(new Date(deadline.dueAt));

  if (deadline.status === 'done') {
    return {
      label: 'Completed',
      tone: 'done',
      shortBadge: `Done · ${shortDate}`,
    };
  }

  if (isDeadlineOverdue(deadline, nowMs, safeTz)) {
    const lateDays = Math.abs(dayDiff);
    if (lateDays === 0) {
      return {
        label: timeLabel ? `Past due (${timeLabel})` : 'Past due today',
        tone: 'overdue',
        shortBadge: 'Past due',
      };
    }
    return {
      label: lateDays === 1 ? '1 day late' : `${lateDays} days late`,
      tone: 'overdue',
      shortBadge: `${lateDays}d late`,
    };
  }

  if (dayDiff === 0) {
    return {
      label: timeLabel ? `Due today · ${timeLabel}` : 'Due today',
      tone: 'soon',
      shortBadge: timeLabel ? `Today ${timeLabel}` : 'Due today',
    };
  }
  if (dayDiff === 1) {
    return {
      label: timeLabel ? `Due tomorrow · ${timeLabel}` : 'Due tomorrow',
      tone: 'soon',
      shortBadge: 'Tomorrow',
    };
  }
  if (dayDiff <= 3) {
    return {
      label: `Due in ${dayDiff} days`,
      tone: 'soon',
      shortBadge: `In ${dayDiff}d`,
    };
  }
  return {
    label: `Due in ${dayDiff} days · ${shortDate}`,
    tone: 'calm',
    shortBadge: shortDate,
  };
}

export function computeReminderTriggerMs(
  deadline: Pick<DeadlineRecord, 'dueAt' | 'hasTime' | 'status' | 'remindOption'>,
): number | null {
  if (deadline.status === 'done' || deadline.remindOption === 'none') return null;

  // For date-only deadlines, anchor reminders to 09:00 local-ish or dueAt minus offset
  const baseAt = deadline.hasTime ? deadline.dueAt : deadline.dueAt - 14 * 3_600_000;
  if (deadline.remindOption === 'at_due') return baseAt;
  if (deadline.remindOption === '1h') return baseAt - 3_600_000;
  if (deadline.remindOption === '1d') return baseAt - 86_400_000;
  return null;
}

export function getDueReminders(
  deadlines: DeadlineRecord[],
  alreadyNotifiedKeys: Set<string>,
  nowMs: number,
  timezone: string,
): DeadlineRecord[] {
  return deadlines
    .filter((d) => {
      if (d.status === 'done' || d.remindOption === 'none') return false;
      const key = `${d.id}_${d.remindOption}_${d.dueAt}`;
      if (alreadyNotifiedKeys.has(key)) return false;

      const triggerMs = computeReminderTriggerMs(d);
      if (triggerMs === null) return false;
      if (nowMs >= triggerMs) return true;
      return isDeadlineOverdue(d, nowMs, timezone);
    })
    .sort((a, b) => a.dueAt - b.dueAt);
}

export function sortDeadlinesByDueAsc(items: DeadlineRecord[]): DeadlineRecord[] {
  return [...items].sort((a, b) => {
    if (a.dueAt !== b.dueAt) return a.dueAt - b.dueAt;
    return a.createdAt - b.createdAt;
  });
}

export function notifyMeaningfulWork(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sarlote:workspace-activity'));
  }
}
