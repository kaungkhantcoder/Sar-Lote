import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Bell,
  CalendarPlus,
  Check,
  Link2,
  Link2Off,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useCanvasStore } from '../../boards/canvasStore.ts';
import { Button, useDesignSystemStore } from '../../design-system/index.ts';
import { addDaysToDateKey, getLocalDateKey, normalizeTimezone } from '../../streak/streakEngine.ts';
import {
  classifyDeadlineForBoard,
  epochMsToLocalInputs,
  formatDeadlineCountdown,
  localDateTimeToEpochMs,
  type BoardDeadlineGroup,
} from '../deadlineEngine.ts';
import { selectBoardDeadlines, useDeadlineStore } from '../deadlineStore.ts';
import {
  REMIND_OPTION_LABELS,
  REMIND_OPTIONS,
  type DeadlineRecord,
  type RemindOption,
} from '../types.ts';

interface DeadlinesPanelProps {
  open: boolean;
  onClose: () => void;
  onFocusObject: (objectId: string) => void;
  onAddDeadlineCard: () => void;
}

const GROUP_ORDER: Array<{ key: BoardDeadlineGroup; label: string }> = [
  { key: 'overdue', label: 'Overdue' },
  { key: 'today', label: 'Today' },
  { key: 'this_week', label: 'This week' },
  { key: 'later', label: 'Later' },
  { key: 'done', label: 'Done' },
];

function CuteEmptyDeadlinesIllustration() {
  return (
    <svg
      width="112"
      height="88"
      viewBox="0 0 112 88"
      fill="none"
      aria-hidden="true"
      className="mx-auto"
    >
      <rect
        x="18"
        y="18"
        width="76"
        height="58"
        rx="14"
        fill="var(--bg-canvas)"
        stroke="var(--border-hairline)"
        strokeWidth="2"
      />
      <rect x="18" y="18" width="76" height="18" rx="14" fill="var(--accent-soft)" />
      <circle cx="36" cy="18" r="4" fill="var(--accent)" />
      <circle cx="76" cy="18" r="4" fill="var(--accent)" />
      <circle cx="44" cy="49" r="3" fill="var(--text-primary)" />
      <circle cx="68" cy="49" r="3" fill="var(--text-primary)" />
      <ellipse cx="38" cy="54" rx="4" ry="2.2" fill="#FF9EBB" opacity="0.7" />
      <ellipse cx="74" cy="54" rx="4" ry="2.2" fill="#FF9EBB" opacity="0.7" />
      <path
        d="M50 56c3 3.5 9 3.5 12 0"
        stroke="var(--text-primary)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function DeadlinesPanel({
  open,
  onClose,
  onFocusObject,
  onAddDeadlineCard,
}: DeadlinesPanelProps) {
  const prefersReducedMotion = useReducedMotion();
  const pushToast = useDesignSystemStore((s) => s.pushToast);
  const storeTimezone = useDesignSystemStore((s) => s.timezone);
  const timezone = useMemo(() => normalizeTimezone(storeTimezone), [storeTimezone]);

  const boardId = useCanvasStore((s) => s.boardId);
  const ownerId = useCanvasStore((s) => s.ownerId);
  const objectsById = useCanvasStore((s) => s.objectsById);

  const deadlinesById = useDeadlineStore((s) => s.deadlinesById);
  const linkingDeadlineId = useDeadlineStore((s) => s.linkingDeadlineId);
  const setLinkingDeadlineId = useDeadlineStore((s) => s.setLinkingDeadlineId);
  const addDeadline = useDeadlineStore((s) => s.addDeadline);
  const updateDeadline = useDeadlineStore((s) => s.updateDeadline);
  const toggleCompleteDeadline = useDeadlineStore((s) => s.toggleCompleteDeadline);
  const deleteDeadline = useDeadlineStore((s) => s.deleteDeadline);
  const undoDeleteDeadline = useDeadlineStore((s) => s.undoDeleteDeadline);

  const todayKey = getLocalDateKey(Date.now(), timezone);
  const tomorrowKey = addDaysToDateKey(todayKey, 1);
  const nextWeekKey = addDaysToDateKey(todayKey, 7);

  const [title, setTitle] = useState('');
  const [dateStr, setDateStr] = useState(todayKey);
  const [timeStr, setTimeStr] = useState('');
  const [note, setNote] = useState('');
  const [remindOption, setRemindOption] = useState<RemindOption>('at_due');
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDateStr, setEditDateStr] = useState('');
  const [editTimeStr, setEditTimeStr] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editRemind, setEditRemind] = useState<RemindOption>('at_due');

  const [popId, setPopId] = useState<string | null>(null);

  const boardDeadlines = useMemo(
    () => selectBoardDeadlines(deadlinesById, boardId),
    [boardId, deadlinesById],
  );

  const nowMs = Date.now();
  const grouped = useMemo(() => {
    const map: Record<BoardDeadlineGroup, DeadlineRecord[]> = {
      overdue: [],
      today: [],
      this_week: [],
      later: [],
      done: [],
    };
    for (const d of boardDeadlines) {
      map[classifyDeadlineForBoard(d, nowMs, timezone)].push(d);
    }
    return map;
  }, [boardDeadlines, nowMs, timezone]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!boardId) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    setSubmitting(true);
    try {
      const hasTime = Boolean(timeStr.trim());
      const dueAt = localDateTimeToEpochMs(
        dateStr || todayKey,
        hasTime ? timeStr : null,
        timezone,
      );
      await addDeadline(ownerId === 'guest' ? null : ownerId, {
        boardId,
        title: cleanTitle,
        note: note.trim(),
        dueAt,
        hasTime,
        status: 'todo',
        linkedObjectId: null,
        remindOption,
      });
      setTitle('');
      setNote('');
      setTimeStr('');
    } finally {
      setSubmitting(false);
    }
  };

  const beginEdit = (d: DeadlineRecord) => {
    const local = epochMsToLocalInputs(d.dueAt, d.hasTime, timezone);
    setEditingId(d.id);
    setEditTitle(d.title);
    setEditDateStr(local.dateStr);
    setEditTimeStr(local.timeStr);
    setEditNote(d.note);
    setEditRemind(d.remindOption);
  };

  const saveEdit = async (d: DeadlineRecord) => {
    const clean = editTitle.trim();
    if (!clean) return;
    const hasTime = Boolean(editTimeStr.trim());
    const dueAt = localDateTimeToEpochMs(
      editDateStr || todayKey,
      hasTime ? editTimeStr : null,
      timezone,
    );
    await updateDeadline(d.id, {
      title: clean,
      note: editNote.trim(),
      dueAt,
      hasTime,
      remindOption: editRemind,
    });
    setEditingId(null);
  };

  const handleToggleDone = async (d: DeadlineRecord) => {
    const res = await toggleCompleteDeadline(d.id);
    if (res?.status === 'done') {
      setPopId(d.id);
      window.setTimeout(() => setPopId((cur) => (cur === d.id ? null : cur)), 700);
    }
  };

  const handleDelete = async (d: DeadlineRecord) => {
    await deleteDeadline(d.id);
    pushToast({
      tone: 'gentle',
      title: `Removed "${d.title}"`,
      actionLabel: 'Undo',
      onAction: () => {
        void undoDeleteDeadline();
      },
    });
  };

  const describeLinkedObject = (objectId: string | null): string | null => {
    if (!objectId) return null;
    const obj = objectsById[objectId];
    if (!obj) return null;
    if ('title' in obj && obj.title) return obj.title;
    if ('text' in obj && obj.text) return obj.text.slice(0, 24);
    if ('label' in obj && obj.label) return obj.label;
    return `${obj.type} item`;
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: 28 }}
          animate={{ opacity: 1, x: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 28 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          onPointerDown={(e) => e.stopPropagation()}
          aria-label="Board deadlines"
          className="fixed top-20 right-4 z-40 w-[min(92vw,376px)] rounded-[22px] bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-4 flex flex-col gap-3 max-h-[calc(100vh-110px)]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold">Deadlines</h2>
              <p className="text-[11px] text-[var(--text-muted)] font-mono-tabular">
                {boardDeadlines.filter((d) => d.status !== 'done').length} upcoming ·{' '}
                {boardDeadlines.filter((d) => d.status === 'done').length} done
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onAddDeadlineCard}
                title="Add deadline card onto canvas"
                className="h-8 px-2.5 rounded-[9px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                <span>Add card</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLinkingDeadlineId(null);
                  onClose();
                }}
                aria-label="Close deadlines panel"
                className="h-8 w-8 rounded-[9px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {linkingDeadlineId && (
            <div className="rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)] px-3 py-2 flex items-center justify-between gap-2 text-xs font-medium">
              <span>Click any item on your canvas to link it.</span>
              <button
                type="button"
                onClick={() => setLinkingDeadlineId(null)}
                className="font-bold underline cursor-pointer shrink-0"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Add Deadline Form */}
          <form
            onSubmit={handleAddSubmit}
            className="rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-3 space-y-2.5"
          >
            <input
              type="text"
              value={title}
              maxLength={120}
              placeholder="What needs to get done?"
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-9 px-2.5 rounded-[9px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
            />

            {/* Quick Date Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { label: 'Today', val: todayKey },
                  { label: 'Tomorrow', val: tomorrowKey },
                  { label: 'Next week', val: nextWeekKey },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => setDateStr(chip.val)}
                  className={[
                    'px-2.5 py-1 rounded-[8px] border text-[11px] font-semibold cursor-pointer transition-colors',
                    dateStr === chip.val
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]',
                  ].join(' ')}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="date"
                value={dateStr}
                aria-label="Due date"
                onChange={(e) => setDateStr(e.target.value)}
                className="h-8 px-2 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-mono-tabular text-[var(--text-primary)]"
              />
              <input
                type="time"
                value={timeStr}
                aria-label="Optional due time"
                onChange={(e) => setTimeStr(e.target.value)}
                className="h-8 px-2 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-mono-tabular text-[var(--text-primary)]"
              />
            </div>

            <div className="grid grid-cols-[1fr_auto] gap-1.5 items-center">
              <div className="flex items-center gap-1.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-2 h-8">
                <Bell className="h-3 w-3 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                <select
                  value={remindOption}
                  aria-label="Reminder timing"
                  onChange={(e) => setRemindOption(e.target.value as RemindOption)}
                  className="w-full bg-transparent text-[11px] text-[var(--text-primary)] outline-none cursor-pointer"
                >
                  {REMIND_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {REMIND_OPTION_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
              <Button
                type="submit"
                size="sm"
                loading={submitting}
                disabled={!title.trim()}
                iconLeft={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Add
              </Button>
            </div>

            <input
              type="text"
              value={note}
              maxLength={500}
              placeholder="Optional note (e.g. Chapters 4–6)"
              onChange={(e) => setNote(e.target.value)}
              className="w-full h-8 px-2.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </form>

          {/* Deadlines List */}
          <div className="flex-1 overflow-y-auto space-y-3 pr-0.5">
            {boardDeadlines.length === 0 ? (
              <div className="rounded-[16px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-6 text-center space-y-2.5">
                <CuteEmptyDeadlinesIllustration />
                <p className="font-display text-sm font-bold">
                  Your desk is clear for now
                </p>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Add an exam date or project milestone above to track it on your board.
                </p>
              </div>
            ) : (
              GROUP_ORDER.map(({ key, label }) => {
                const items = grouped[key];
                if (items.length === 0) return null;
                return (
                  <section key={key} className="space-y-1.5">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] px-1 flex items-center justify-between">
                      <span>{label}</span>
                      <span className="font-mono-tabular">{items.length}</span>
                    </h3>
                    <ul className="space-y-1.5">
                      {items.map((d) => {
                        const countdown = formatDeadlineCountdown(d, nowMs, timezone);
                        const linkedLabel = describeLinkedObject(d.linkedObjectId);
                        const isEditingRow = editingId === d.id;
                        const isPopping = popId === d.id;

                        const toneClass =
                          countdown.tone === 'overdue'
                            ? 'text-[var(--warning)]'
                            : countdown.tone === 'soon'
                              ? 'text-[var(--accent)]'
                              : 'text-[var(--text-muted)]';

                        if (isEditingRow) {
                          return (
                            <li
                              key={d.id}
                              className="rounded-[12px] bg-[var(--bg-canvas)] border border-[var(--accent)] p-2.5 space-y-2"
                            >
                              <input
                                type="text"
                                value={editTitle}
                                maxLength={120}
                                onChange={(e) => setEditTitle(e.target.value)}
                                className="w-full h-8 px-2 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-medium"
                              />
                              <div className="grid grid-cols-2 gap-1.5">
                                <input
                                  type="date"
                                  value={editDateStr}
                                  onChange={(e) => setEditDateStr(e.target.value)}
                                  className="h-8 px-2 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-mono-tabular"
                                />
                                <input
                                  type="time"
                                  value={editTimeStr}
                                  onChange={(e) => setEditTimeStr(e.target.value)}
                                  className="h-8 px-2 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-mono-tabular"
                                />
                              </div>
                              <select
                                value={editRemind}
                                onChange={(e) => setEditRemind(e.target.value as RemindOption)}
                                className="w-full h-8 px-2 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px]"
                              >
                                {REMIND_OPTIONS.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {REMIND_OPTION_LABELS[opt]}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={editNote}
                                maxLength={500}
                                placeholder="Note..."
                                onChange={(e) => setEditNote(e.target.value)}
                                className="w-full h-8 px-2 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px]"
                              />
                              <div className="flex justify-end gap-1.5">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setEditingId(null)}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  variant="primary"
                                  size="sm"
                                  onClick={() => void saveEdit(d)}
                                >
                                  Save
                                </Button>
                              </div>
                            </li>
                          );
                        }

                        return (
                          <li
                            key={d.id}
                            className={[
                              'relative rounded-[12px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-2.5 flex items-start gap-2.5 group transition-colors',
                              d.linkedObjectId ? 'hover:border-[var(--accent)]' : '',
                            ].join(' ')}
                          >
                            {/* Completion Check Circle */}
                            <button
                              type="button"
                              aria-label={
                                d.status === 'done'
                                  ? `Mark "${d.title}" incomplete`
                                  : `Complete "${d.title}"`
                              }
                              onClick={() => void handleToggleDone(d)}
                              className={[
                                'mt-0.5 h-5 w-5 rounded-full border-2 flex items-center justify-center shrink-0 cursor-pointer transition-all',
                                d.status === 'done'
                                  ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)]',
                              ].join(' ')}
                            >
                              {d.status === 'done' && <Check className="h-3 w-3" aria-hidden="true" />}
                            </button>

                            {/* Confetti pop on completion */}
                            {isPopping && !prefersReducedMotion && (
                              <span className="pointer-events-none absolute left-3 top-3">
                                {['#1F6F54', '#FF8FA3', '#FDF0A6', '#82A8FF'].map((c, idx) => (
                                  <motion.span
                                    key={idx}
                                    initial={{ opacity: 1, x: 0, y: 0, scale: 0.7 }}
                                    animate={{
                                      opacity: 0,
                                      x: Math.cos((idx / 4) * Math.PI * 2) * 18,
                                      y: Math.sin((idx / 4) * Math.PI * 2) * 18,
                                      scale: 1,
                                    }}
                                    transition={{ duration: 0.5 }}
                                    style={{ backgroundColor: c }}
                                    className="absolute h-1.5 w-1.5 rounded-full"
                                  />
                                ))}
                              </span>
                            )}

                            {/* Title + Countdown + Linked badge */}
                            <div
                              onClick={() => {
                                if (d.linkedObjectId) onFocusObject(d.linkedObjectId);
                              }}
                              className={[
                                'min-w-0 flex-1',
                                d.linkedObjectId ? 'cursor-pointer' : '',
                              ].join(' ')}
                            >
                              <p
                                className={[
                                  'text-xs font-semibold leading-snug transition-all',
                                  d.status === 'done'
                                    ? 'line-through text-[var(--text-muted)]'
                                    : 'text-[var(--text-primary)]',
                                ].join(' ')}
                              >
                                {d.title}
                              </p>
                              <p className={`text-[11px] font-medium mt-0.5 ${toneClass}`}>
                                {countdown.label}
                              </p>
                              {d.note && (
                                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 line-clamp-2">
                                  {d.note}
                                </p>
                              )}
                              {linkedLabel && (
                                <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--accent)]">
                                  <Link2 className="h-3 w-3" aria-hidden="true" />
                                  <span className="truncate max-w-[160px]">{linkedLabel}</span>
                                </span>
                              )}
                            </div>

                            {/* Row Actions */}
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                title={d.linkedObjectId ? 'Unlink object' : 'Link to canvas object'}
                                aria-label={d.linkedObjectId ? 'Unlink object' : 'Link to object'}
                                onClick={() => {
                                  if (d.linkedObjectId) {
                                    void updateDeadline(d.id, { linkedObjectId: null });
                                  } else {
                                    setLinkingDeadlineId(d.id);
                                  }
                                }}
                                className={[
                                  'h-7 w-7 rounded-[7px] inline-flex items-center justify-center cursor-pointer',
                                  linkingDeadlineId === d.id
                                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]',
                                ].join(' ')}
                              >
                                {d.linkedObjectId ? (
                                  <Link2Off className="h-3.5 w-3.5" aria-hidden="true" />
                                ) : (
                                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                              </button>
                              <button
                                type="button"
                                title="Edit deadline"
                                aria-label={`Edit ${d.title}`}
                                onClick={() => beginEdit(d)}
                                className="h-7 w-7 rounded-[7px] inline-flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                title="Delete deadline"
                                aria-label={`Delete ${d.title}`}
                                onClick={() => void handleDelete(d)}
                                className="h-7 w-7 rounded-[7px] inline-flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
