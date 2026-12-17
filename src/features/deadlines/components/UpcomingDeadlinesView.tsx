import { CalendarCheck2, Check, Eye, EyeOff, Link2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { BoardRecord } from '../../boards/types.ts';
import { THEME_PALETTES, useDesignSystemStore } from '../../design-system/index.ts';
import { getLocalDateKey, normalizeTimezone } from '../../streak/streakEngine.ts';
import {
  classifyDeadlineForUpcoming,
  formatDeadlineCountdown,
  isDeadlineOverdue,
  sortDeadlinesByDueAsc,
  type UpcomingDeadlineGroup,
} from '../deadlineEngine.ts';
import { useDeadlineStore } from '../deadlineStore.ts';
import type { DeadlineRecord } from '../types.ts';

interface UpcomingDeadlinesViewProps {
  boards: BoardRecord[];
  onOpenBoardDeadline: (board: BoardRecord, deadline: DeadlineRecord) => void;
}

const UPCOMING_GROUPS: Array<{ key: UpcomingDeadlineGroup; label: string }> = [
  { key: 'overdue', label: 'Overdue' },
  { key: 'today', label: 'Today' },
  { key: 'tomorrow', label: 'Tomorrow' },
  { key: 'this_week', label: 'This week' },
  { key: 'later', label: 'Later' },
  { key: 'done', label: 'Done' },
];

export function UpcomingDeadlinesView({
  boards,
  onOpenBoardDeadline,
}: UpcomingDeadlinesViewProps) {
  const storeTimezone = useDesignSystemStore((s) => s.timezone);
  const timezone = useMemo(() => normalizeTimezone(storeTimezone), [storeTimezone]);

  const deadlinesById = useDeadlineStore((s) => s.deadlinesById);
  const toggleCompleteDeadline = useDeadlineStore((s) => s.toggleCompleteDeadline);

  const [boardFilterId, setBoardFilterId] = useState<string>('all');
  const [hideCompleted, setHideCompleted] = useState(true);

  const boardMap = useMemo(() => {
    const map: Record<string, BoardRecord> = {};
    for (const b of boards) {
      map[b.id] = b;
    }
    return map;
  }, [boards]);

  const nowMs = Date.now();
  const todayKey = getLocalDateKey(nowMs, timezone);

  const allDeadlines = useMemo(
    () => sortDeadlinesByDueAsc(Object.values(deadlinesById).filter((d) => Boolean(boardMap[d.boardId]))),
    [boardMap, deadlinesById],
  );

  const filtered = useMemo(() => {
    return allDeadlines.filter((d) => {
      if (boardFilterId !== 'all' && d.boardId !== boardFilterId) return false;
      if (hideCompleted && d.status === 'done') return false;
      return true;
    });
  }, [allDeadlines, boardFilterId, hideCompleted]);

  const summary = useMemo(() => {
    let dueToday = 0;
    let overdue = 0;
    for (const d of allDeadlines) {
      if (boardFilterId !== 'all' && d.boardId !== boardFilterId) continue;
      if (d.status === 'done') continue;
      if (isDeadlineOverdue(d, nowMs, timezone)) overdue += 1;
      else if (getLocalDateKey(d.dueAt, timezone) === todayKey) dueToday += 1;
    }
    return { dueToday, overdue };
  }, [allDeadlines, boardFilterId, nowMs, timezone, todayKey]);

  const grouped = useMemo(() => {
    const map: Record<UpcomingDeadlineGroup, DeadlineRecord[]> = {
      overdue: [],
      today: [],
      tomorrow: [],
      this_week: [],
      later: [],
      done: [],
    };
    for (const d of filtered) {
      map[classifyDeadlineForUpcoming(d, nowMs, timezone)].push(d);
    }
    return map;
  }, [filtered, nowMs, timezone]);

  return (
    <div className="space-y-6">
      {/* Summary & Filters */}
      <div className="rounded-[18px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)] flex items-center justify-center shrink-0">
            <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold">
              {summary.dueToday} due today · {summary.overdue} overdue
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Tap any deadline to jump straight into its board.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={boardFilterId}
            aria-label="Filter deadlines by board"
            onChange={(e) => setBoardFilterId(e.target.value)}
            className="h-9 px-3 rounded-[10px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
          >
            <option value="all">All boards ({boards.length})</option>
            {boards.map((b) => (
              <option key={b.id} value={b.id}>
                {b.coverEmoji ? `${b.coverEmoji} ` : ''}
                {b.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setHideCompleted((v) => !v)}
            className="h-9 px-3 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {hideCompleted ? (
              <>
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hide completed</span>
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Showing completed</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Grouped Deadlines */}
      {filtered.length === 0 ? (
        <div className="rounded-[20px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-10 text-center space-y-2">
          <p className="font-display text-base font-bold">Everything looks calm and clear</p>
          <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto leading-relaxed">
            Open any study board and click &ldquo;Deadlines&rdquo; in the top bar to schedule upcoming
            milestones, exams, or deliverables.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {UPCOMING_GROUPS.map(({ key, label }) => {
            const rows = grouped[key];
            if (rows.length === 0) return null;

            return (
              <section key={key} className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] px-1 flex items-center justify-between">
                  <span>{label}</span>
                  <span className="font-mono-tabular">{rows.length}</span>
                </h3>
                <div className="rounded-[18px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] divide-y divide-[var(--border-hairline)] overflow-hidden">
                  {rows.map((d) => {
                    const board = boardMap[d.boardId];
                    if (!board) return null;
                    const palette =
                      THEME_PALETTES.find((p) => p.id === board.themeId) ?? THEME_PALETTES[0];
                    const dotColor = board.coverColor || palette.swatches.light.accent;
                    const countdown = formatDeadlineCountdown(d, nowMs, timezone);
                    const toneColor =
                      countdown.tone === 'overdue'
                        ? 'text-[var(--warning)]'
                        : countdown.tone === 'soon'
                          ? 'text-[var(--accent)]'
                          : 'text-[var(--text-muted)]';

                    return (
                      <div
                        key={d.id}
                        className="px-4 py-3 flex items-center gap-3 hover:bg-[var(--bg-canvas)]/70 transition-colors"
                      >
                        <button
                          type="button"
                          aria-label={
                            d.status === 'done'
                              ? `Mark "${d.title}" incomplete`
                              : `Complete "${d.title}"`
                          }
                          onClick={() => void toggleCompleteDeadline(d.id)}
                          className={[
                            'h-5 w-5 rounded-full border-2 flex items-center justify-center shrink-0 cursor-pointer transition-colors',
                            d.status === 'done'
                              ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent)]',
                          ].join(' ')}
                        >
                          {d.status === 'done' && <Check className="h-3 w-3" aria-hidden="true" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenBoardDeadline(board, d)}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={[
                                'text-sm font-semibold truncate',
                                d.status === 'done'
                                  ? 'line-through text-[var(--text-muted)]'
                                  : 'text-[var(--text-primary)]',
                              ].join(' ')}
                            >
                              {d.title}
                            </span>
                            {d.linkedObjectId && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--accent)]">
                                <Link2 className="h-3 w-3" aria-hidden="true" />
                                <span>Linked item</span>
                              </span>
                            )}
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs">
                            <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)] font-medium">
                              <span
                                style={{ backgroundColor: dotColor }}
                                className="h-2.5 w-2.5 rounded-full border border-black/15 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="truncate max-w-[180px]">
                                {board.coverEmoji ? `${board.coverEmoji} ` : ''}
                                {board.title}
                              </span>
                            </span>
                            <span className={`font-medium ${toneColor}`}>{countdown.label}</span>
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
