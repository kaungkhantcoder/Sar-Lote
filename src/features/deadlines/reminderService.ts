import { useEffect, useRef } from 'react';
import { useDesignSystemStore } from '../design-system/index.ts';
import { getLocalDateKey, normalizeTimezone } from '../streak/streakEngine.ts';
import {
  formatDeadlineCountdown,
  getDueReminders,
  isDeadlineOverdue,
} from './deadlineEngine.ts';
import type { DeadlineRecord } from './types.ts';

export type BrowserNotificationState = 'default' | 'granted' | 'denied' | 'unsupported';

export function getNotificationPermissionState(): BrowserNotificationState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

/**
 * Registers the notification service worker and requests permission ONLY when
 * explicitly triggered by a user button click. Never call on initial page load.
 */
export async function requestNotificationPermissionOptIn(): Promise<BrowserNotificationState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    if ('serviceWorker' in navigator) {
      await navigator.serviceWorker.register('/sw-notifications.js');
    }
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return getNotificationPermissionState();
  }
}

export async function showBrowserReminderNotification(
  deadline: DeadlineRecord,
  countdownLabel: string,
): Promise<boolean> {
  if (getNotificationPermissionState() !== 'granted') return false;

  const title = `Sar Lote · ${deadline.title}`;
  const options: NotificationOptions = {
    body: countdownLabel,
    tag: `sarlote_deadline_${deadline.id}`,
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration('/sw-notifications.js');
      if (reg) {
        await reg.showNotification(title, options);
        return true;
      }
    }
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

export function useDeadlineReminders(
  deadlines: DeadlineRecord[],
  onOpenDeadline?: (deadline: DeadlineRecord) => void,
): void {
  const pushToast = useDesignSystemStore((s) => s.pushToast);
  const storeTimezone = useDesignSystemStore((s) => s.timezone);
  const timezone = normalizeTimezone(storeTimezone);

  const sessionBannerShownRef = useRef(false);
  const notifiedKeysRef = useRef<Set<string>>(new Set());

  // In-app reminder summary toast once per session after deadlines hydrate
  useEffect(() => {
    if (sessionBannerShownRef.current || deadlines.length === 0) return;

    const nowMs = Date.now();
    const todayKey = getLocalDateKey(nowMs, timezone);
    let overdueCount = 0;
    let dueTodayCount = 0;
    let firstTarget: DeadlineRecord | null = null;

    for (const d of deadlines) {
      if (d.status === 'done') continue;
      if (isDeadlineOverdue(d, nowMs, timezone)) {
        overdueCount += 1;
        if (!firstTarget) firstTarget = d;
      } else if (getLocalDateKey(d.dueAt, timezone) === todayKey) {
        dueTodayCount += 1;
        if (!firstTarget) firstTarget = d;
      }
    }

    if (overdueCount === 0 && dueTodayCount === 0) return;
    sessionBannerShownRef.current = true;

    const parts: string[] = [];
    if (dueTodayCount > 0) parts.push(`${dueTodayCount} due today`);
    if (overdueCount > 0) parts.push(`${overdueCount} past due`);

    pushToast({
      tone: 'gentle',
      title: parts.join(' · '),
      description: firstTarget ? `Next up: ${firstTarget.title}` : undefined,
      actionLabel: firstTarget && onOpenDeadline ? 'View' : undefined,
      onAction: firstTarget && onOpenDeadline ? () => onOpenDeadline(firstTarget) : undefined,
    });
  }, [deadlines, onOpenDeadline, pushToast, timezone]);

  // Periodic reminder check every 30s (never prompts for Notification permission automatically)
  useEffect(() => {
    if (deadlines.length === 0) return;

    const checkNow = () => {
      const nowMs = Date.now();
      const due = getDueReminders(deadlines, notifiedKeysRef.current, nowMs, timezone);
      for (const item of due.slice(0, 3)) {
        const key = `${item.id}_${item.remindOption}_${item.dueAt}`;
        notifiedKeysRef.current.add(key);

        const countdown = formatDeadlineCountdown(item, nowMs, timezone);
        pushToast({
          tone: 'gentle',
          title: `Reminder: ${item.title}`,
          description: countdown.label,
          actionLabel: onOpenDeadline ? 'Open' : undefined,
          onAction: onOpenDeadline ? () => onOpenDeadline(item) : undefined,
        });

        if (getNotificationPermissionState() === 'granted') {
          void showBrowserReminderNotification(item, countdown.label);
        }
      }
    };

    checkNow();
    const timer = window.setInterval(checkNow, 30_000);
    return () => window.clearInterval(timer);
  }, [deadlines, onOpenDeadline, pushToast, timezone]);
}
