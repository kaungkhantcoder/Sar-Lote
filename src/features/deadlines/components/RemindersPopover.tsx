import { Bell, BellOff, BellRing, Check } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useDesignSystemStore } from '../../design-system/index.ts';
import { getLocalDateKey, normalizeTimezone } from '../../streak/streakEngine.ts';
import { formatDeadlineCountdown, isDeadlineOverdue, sortDeadlinesByDueAsc } from '../deadlineEngine.ts';
import {
  getNotificationPermissionState,
  requestNotificationPermissionOptIn,
  type BrowserNotificationState,
} from '../reminderService.ts';
import type { DeadlineRecord } from '../types.ts';

interface RemindersPopoverProps {
  deadlines: DeadlineRecord[];
  onSelectDeadline: (deadline: DeadlineRecord) => void;
}

export function RemindersPopover({ deadlines, onSelectDeadline }: RemindersPopoverProps) {
  const [open, setOpen] = useState(false);
  const [permission, setPermission] = useState<BrowserNotificationState>(() =>
    getNotificationPermissionState(),
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const storeTimezone = useDesignSystemStore((s) => s.timezone);
  const pushToast = useDesignSystemStore((s) => s.pushToast);
  const timezone = useMemo(() => normalizeTimezone(storeTimezone), [storeTimezone]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [open]);

  const nowMs = Date.now();
  const todayKey = getLocalDateKey(nowMs, timezone);

  const urgentDeadlines = useMemo(() => {
    return sortDeadlinesByDueAsc(deadlines).filter((d) => {
      if (d.status === 'done') return false;
      return (
        isDeadlineOverdue(d, nowMs, timezone) ||
        getLocalDateKey(d.dueAt, timezone) === todayKey
      );
    });
  }, [deadlines, nowMs, timezone, todayKey]);

  const handleEnableBrowserAlerts = async () => {
    const next = await requestNotificationPermissionOptIn();
    setPermission(next);
    if (next === 'granted') {
      pushToast({
        tone: 'success',
        title: 'Browser reminders enabled',
        description: 'We will gently nudge you when your reminders trigger.',
      });
    } else if (next === 'denied') {
      pushToast({
        tone: 'gentle',
        title: 'Using in-app reminders',
        description: 'Browser alerts were declined — we will remind you right inside Sar Lote.',
      });
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setPermission(getNotificationPermissionState());
          setOpen((v) => !v);
        }}
        aria-label={`Reminders (${urgentDeadlines.length} due today or past due)`}
        title="Reminders"
        className="relative h-9 w-9 sm:h-10 sm:w-10 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] inline-flex items-center justify-center cursor-pointer transition-colors text-[var(--text-primary)]"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {urgentDeadlines.length > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] font-mono-tabular text-[10px] font-bold flex items-center justify-center shadow-xs">
            {urgentDeadlines.length > 9 ? '9+' : urgentDeadlines.length}
          </span>
        )}
      </button>

      {open && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute right-0 top-12 z-50 w-80 rounded-[18px] bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold">Reminders</h3>
            <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
              {urgentDeadlines.length} urgent
            </span>
          </div>

          {urgentDeadlines.length === 0 ? (
            <div className="rounded-[12px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-4 text-center">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Nothing due today or past due. Enjoy a calm study session!
              </p>
            </div>
          ) : (
            <ul className="max-h-56 overflow-y-auto space-y-1.5 pr-0.5">
              {urgentDeadlines.map((d) => {
                const c = formatDeadlineCountdown(d, nowMs, timezone);
                return (
                  <li key={d.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onSelectDeadline(d);
                      }}
                      className="w-full text-left rounded-[11px] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] border border-[var(--border-hairline)] px-3 py-2 cursor-pointer transition-colors"
                    >
                      <p className="text-xs font-semibold truncate">{d.title}</p>
                      <p
                        className={[
                          'text-[11px] font-medium mt-0.5',
                          c.tone === 'overdue' ? 'text-[var(--warning)]' : 'text-[var(--accent)]',
                        ].join(' ')}
                      >
                        {c.label}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Browser notification opt-in footer (never requested on first load) */}
          <div className="pt-2.5 border-t border-[var(--border-hairline)]">
            {permission === 'default' && (
              <button
                type="button"
                onClick={() => void handleEnableBrowserAlerts()}
                className="w-full h-9 px-3 rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)] hover:brightness-95 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Enable browser alerts</span>
              </button>
            )}
            {permission === 'granted' && (
              <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--accent)] px-1">
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Browser alerts enabled (with in-app backup)</span>
              </div>
            )}
            {(permission === 'denied' || permission === 'unsupported') && (
              <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)] px-1">
                <BellOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Using gentle in-app reminders</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
