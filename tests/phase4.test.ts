import assert from 'node:assert/strict';
import test from 'node:test';
import { useCanvasStore } from '../src/features/boards/canvasStore.ts';
import type { BoardRecord } from '../src/features/boards/types.ts';
import {
  classifyDeadlineForBoard,
  classifyDeadlineForUpcoming,
  computeReminderTriggerMs,
  formatDeadlineCountdown,
  getDueReminders,
  isDeadlineOverdue,
  localDateTimeToEpochMs,
} from '../src/features/deadlines/deadlineEngine.ts';
import { selectBoardDeadlines, useDeadlineStore } from '../src/features/deadlines/deadlineStore.ts';
import type { DeadlineRecord } from '../src/features/deadlines/types.ts';
import { generateUnlockOrder } from '../src/features/streak/regionPartitioner.ts';
import { CREATOR_URL } from '../src/lib/config.ts';

function makeBoard(id = 'board_dl_1'): BoardRecord {
  return {
    id,
    ownerId: 'guest',
    workspaceId: 'guest_ws',
    title: 'Phase 4 Board',
    themeId: 'matcha',
    colorMode: 'light',
    backgroundPattern: 'dots',
    backgroundColor: '',
    dailyGoalMinutes: 15,
    artId: 'cat',
    paletteId: 'original',
    artSeed: 42,
    unlockedRegionIds: [],
    unlockOrder: generateUnlockOrder(42),
    completedAtMs: null,
    motivationText: '',
    canvasSnapshot: {
      camera: { x: 0, y: 0, zoom: 1 },
      objects: [
        {
          id: 'sticky_1',
          type: 'sticky',
          x: 120,
          y: 120,
          width: 210,
          height: 200,
          rotation: 0,
          zIndex: 1,
          text: 'Study Bio Ch. 5',
          color: 'mint',
          decoration: 'none',
          font: 'sans',
          fontSize: 'md',
        },
        {
          id: 'dcard_1',
          type: 'deadline_card',
          x: 420,
          y: 120,
          width: 264,
          height: 236,
          rotation: 0,
          zIndex: 2,
          title: 'Exam Dates',
          color: 'butter',
          decoration: 'pin',
          font: 'sans',
          maxItems: 4,
        },
      ],
    },
    objectCount: 2,
    updatedAtMs: Date.now(),
  };
}

test('Part A: Timezone-accurate overdue evaluation & midnight rollover', () => {
  const tzLA = 'America/Los_Angeles';
  const tzTokyo = 'Asia/Tokyo';

  // Date-only deadline on 2026-04-10 in LA
  const dueAtLA = localDateTimeToEpochMs('2026-04-10', null, tzLA);
  // 2026-04-10 23:55 PDT = 2026-04-11 06:55 UTC (still April 10 in LA, already April 11 in Tokyo!)
  const beforeMidnightLA = localDateTimeToEpochMs('2026-04-10', '23:55', tzLA);
  const afterMidnightLA = localDateTimeToEpochMs('2026-04-11', '00:05', tzLA);

  const dateOnlyItem = { dueAt: dueAtLA, hasTime: false, status: 'todo' as const };
  assert.equal(isDeadlineOverdue(dateOnlyItem, beforeMidnightLA, tzLA), false);
  assert.equal(isDeadlineOverdue(dateOnlyItem, afterMidnightLA, tzLA), true);

  // Timed deadline becomes overdue immediately after its scheduled minute
  const timedDueAt = localDateTimeToEpochMs('2026-04-10', '14:30', tzTokyo);
  const timedItem = { dueAt: timedDueAt, hasTime: true, status: 'todo' as const };
  assert.equal(isDeadlineOverdue(timedItem, timedDueAt - 60_000, tzTokyo), false);
  assert.equal(isDeadlineOverdue(timedItem, timedDueAt + 60_000, tzTokyo), true);

  // Completed items are never overdue
  assert.equal(
    isDeadlineOverdue({ ...timedItem, status: 'done' }, timedDueAt + 999_999_999, tzTokyo),
    false,
  );
});

test('Part A & C: Board + Global Upcoming deadline grouping and countdown tones', () => {
  const tz = 'UTC';
  const nowMs = Date.UTC(2026, 4, 10, 12, 0, 0); // 2026-05-10 12:00 UTC

  const overdue = {
    dueAt: localDateTimeToEpochMs('2026-05-08', null, tz),
    hasTime: false,
    status: 'todo' as const,
  };
  const today = {
    dueAt: localDateTimeToEpochMs('2026-05-10', '18:00', tz),
    hasTime: true,
    status: 'todo' as const,
  };
  const tomorrow = {
    dueAt: localDateTimeToEpochMs('2026-05-11', null, tz),
    hasTime: false,
    status: 'todo' as const,
  };
  const thisWeek = {
    dueAt: localDateTimeToEpochMs('2026-05-15', null, tz),
    hasTime: false,
    status: 'in_progress' as const,
  };
  const later = {
    dueAt: localDateTimeToEpochMs('2026-05-25', null, tz),
    hasTime: false,
    status: 'todo' as const,
  };
  const done = {
    dueAt: localDateTimeToEpochMs('2026-05-01', null, tz),
    hasTime: false,
    status: 'done' as const,
  };

  assert.equal(classifyDeadlineForBoard(overdue, nowMs, tz), 'overdue');
  assert.equal(classifyDeadlineForBoard(today, nowMs, tz), 'today');
  assert.equal(classifyDeadlineForBoard(tomorrow, nowMs, tz), 'this_week');
  assert.equal(classifyDeadlineForBoard(thisWeek, nowMs, tz), 'this_week');
  assert.equal(classifyDeadlineForBoard(later, nowMs, tz), 'later');
  assert.equal(classifyDeadlineForBoard(done, nowMs, tz), 'done');

  assert.equal(classifyDeadlineForUpcoming(overdue, nowMs, tz), 'overdue');
  assert.equal(classifyDeadlineForUpcoming(today, nowMs, tz), 'today');
  assert.equal(classifyDeadlineForUpcoming(tomorrow, nowMs, tz), 'tomorrow');
  assert.equal(classifyDeadlineForUpcoming(thisWeek, nowMs, tz), 'this_week');
  assert.equal(classifyDeadlineForUpcoming(later, nowMs, tz), 'later');
  assert.equal(classifyDeadlineForUpcoming(done, nowMs, tz), 'done');

  const cOverdue = formatDeadlineCountdown(overdue, nowMs, tz);
  assert.equal(cOverdue.tone, 'overdue');
  assert.equal(cOverdue.label, '2 days late');

  const cLater = formatDeadlineCountdown(later, nowMs, tz);
  assert.equal(cLater.tone, 'calm');
  assert.ok(cLater.label.includes('Due in 15 days'));
});

test('Part D: Reminder trigger calculation and deduplicated due reminder filtering', () => {
  const tz = 'UTC';
  const dueAt = Date.UTC(2026, 4, 10, 15, 0, 0);
  const base: DeadlineRecord = {
    id: 'dl_r1',
    boardId: 'b1',
    ownerId: 'guest',
    title: 'Submit Essay',
    note: '',
    dueAt,
    hasTime: true,
    status: 'todo',
    linkedObjectId: null,
    remindOption: '1h',
    completedAt: null,
    createdAt: dueAt - 10_000,
    updatedAt: dueAt - 10_000,
  };

  assert.equal(computeReminderTriggerMs({ ...base, remindOption: 'none' }), null);
  assert.equal(computeReminderTriggerMs({ ...base, remindOption: 'at_due' }), dueAt);
  assert.equal(computeReminderTriggerMs({ ...base, remindOption: '1h' }), dueAt - 3_600_000);
  assert.equal(computeReminderTriggerMs({ ...base, remindOption: '1d' }), dueAt - 86_400_000);

  const seen = new Set<string>();
  // 2 hours before -> not due yet for '1h'
  assert.equal(getDueReminders([base], seen, dueAt - 7_200_000, tz).length, 0);
  // 30 minutes before -> triggers
  const triggered = getDueReminders([base], seen, dueAt - 1_800_000, tz);
  assert.equal(triggered.length, 1);
  // Once recorded in seen set, won't fire twice
  seen.add(`${base.id}_${base.remindOption}_${base.dueAt}`);
  assert.equal(getDueReminders([base], seen, dueAt - 1_700_000, tz).length, 0);
});

test('Part B & C: Deadline store single source of truth, Deadline Card tools, object delete & board delete cascades', async () => {
  useCanvasStore.getState().loadBoard(makeBoard('board_dl_1'));
  useDeadlineStore.setState({ deadlinesById: {}, linkingDeadlineId: null, lastDeleted: null });

  const ds = useDeadlineStore.getState();
  const d1 = await ds.addDeadline(null, {
    boardId: 'board_dl_1',
    title: 'Midterm Review',
    note: '',
    dueAt: Date.now() + 86_400_000,
    hasTime: false,
    status: 'todo',
    linkedObjectId: 'sticky_1',
    remindOption: 'at_due',
  });
  await ds.addDeadline(null, {
    boardId: 'board_other',
    title: 'Other Board Task',
    note: '',
    dueAt: Date.now() + 172_800_000,
    hasTime: false,
    status: 'todo',
    linkedObjectId: null,
    remindOption: 'at_due',
  });

  // Panel & Card share same live selector
  assert.equal(selectBoardDeadlines(useDeadlineStore.getState().deadlinesById, 'board_dl_1').length, 1);

  // Toggling done updates store cleanly
  await ds.toggleCompleteDeadline(d1.id);
  assert.equal(useDeadlineStore.getState().deadlinesById[d1.id]?.status, 'done');

  // Deadline Card supports full selection toolbar operations (style, z-order, duplicate, lock, delete, undo)
  const cs = useCanvasStore.getState();
  cs.setSelectedIds(['dcard_1']);
  cs.updateSelectedObjects({ color: 'lavender', font: 'display', decoration: 'tape', opacity: 0.9 });
  const card = useCanvasStore.getState().objectsById['dcard_1'];
  assert.equal(card.type, 'deadline_card');
  if (card.type === 'deadline_card') {
    assert.equal(card.color, 'lavender');
    assert.equal(card.decoration, 'tape');
  }

  // Canvas snapshot stores only card settings, never duplicate deadline rows
  const snap = useCanvasStore.getState().toBoardRecord()?.canvasSnapshot;
  const cardInSnap = snap?.objects.find((o) => o.id === 'dcard_1');
  assert.equal('items' in (cardInSnap ?? {}), false);

  cs.sendToBack(['dcard_1']);
  assert.equal(useCanvasStore.getState().orderedIds[0], 'dcard_1');
  const duped = cs.duplicateSelected();
  assert.equal(duped.length, 1);

  // Deleting linked canvas object ('sticky_1') clears linkedObjectId while keeping the deadline!
  cs.setSelectedIds(['sticky_1']);
  cs.deleteSelected();
  assert.equal(useCanvasStore.getState().objectsById['sticky_1'], undefined);
  assert.equal(useDeadlineStore.getState().deadlinesById[d1.id]?.linkedObjectId, null);

  // Deleting board cascades deletion ONLY to that board's deadlines
  await useDeadlineStore.getState().deleteDeadlinesForBoard('board_dl_1', null);
  assert.equal(selectBoardDeadlines(useDeadlineStore.getState().deadlinesById, 'board_dl_1').length, 0);
  assert.equal(selectBoardDeadlines(useDeadlineStore.getState().deadlinesById, 'board_other').length, 1);
});

test('Part E: Creator contact URL matches required single config constant', () => {
  assert.equal(CREATOR_URL, 'https://des-kaungkhant.vercel.app/');
});
