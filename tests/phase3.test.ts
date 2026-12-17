import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../server.ts';
import { useCanvasStore } from '../src/features/boards/canvasStore.ts';
import type { BoardRecord } from '../src/features/boards/types.ts';
import {
  PALETTE_PRESET_IDS,
  PIXEL_ART_CATALOG,
  PIXEL_ART_REGION_COUNT,
  PIXEL_ART_SIZE,
} from '../src/features/streak/pixelArtData.ts';
import {
  generateUnlockOrder,
  getArtRegionMap,
  hexToGrayscaleHex,
} from '../src/features/streak/regionPartitioner.ts';
import {
  computeBoardStreakSummary,
  evaluateHeartbeat,
  getLocalDateKey,
  MAX_HEARTBEAT_DELTA_SECONDS,
} from '../src/features/streak/streakEngine.ts';

function makeTestBoard(): BoardRecord {
  return {
    id: 'board_test_1',
    ownerId: 'guest',
    workspaceId: 'guest_ws',
    title: 'Phase 3 Test Board',
    coverColor: '#C7F5DC',
    coverEmoji: '🌿',
    themeId: 'matcha',
    colorMode: 'light',
    backgroundPattern: 'dots',
    backgroundColor: '',
    dailyGoalMinutes: 15,
    artId: 'cat',
    paletteId: 'original',
    artSeed: 123,
    unlockedRegionIds: [],
    unlockOrder: generateUnlockOrder(123),
    completedAtMs: null,
    motivationText: '',
    canvasSnapshot: {
      camera: { x: 0, y: 0, zoom: 1 },
      objects: [
        {
          id: 'obj_a',
          type: 'sticky',
          x: 100,
          y: 100,
          width: 200,
          height: 200,
          rotation: 0,
          zIndex: 1,
          text: 'Note A',
          color: 'mint',
          decoration: 'none',
          font: 'sans',
          fontSize: 'md',
        },
        {
          id: 'obj_b',
          type: 'sticky',
          x: 340,
          y: 100,
          width: 200,
          height: 200,
          rotation: 0,
          zIndex: 2,
          text: 'Note B',
          color: 'rose',
          decoration: 'none',
          font: 'sans',
          fontSize: 'md',
        },
        {
          id: 'obj_c',
          type: 'text',
          x: 580,
          y: 100,
          width: 200,
          height: 80,
          rotation: 0,
          zIndex: 3,
          text: 'Heading C',
          bold: false,
          italic: false,
          font: 'display',
          fontSize: 'lg',
          colorHex: '#1B1E1A',
        },
      ],
    },
    objectCount: 3,
    updatedAtMs: Date.now(),
  };
}

// ---------------- PART A TESTS ----------------

test('Part A: Bring to front / forward / backward / send to back + undo (single & multi-select)', () => {
  const store = useCanvasStore.getState();
  store.loadBoard(makeTestBoard());

  // Bring obj_a forward: [a, b, c] -> [b, a, c]
  store.bringForward(['obj_a']);
  assert.deepEqual(useCanvasStore.getState().orderedIds, ['obj_b', 'obj_a', 'obj_c']);

  // Bring obj_b to front: [b, a, c] -> [a, c, b]
  store.bringToFront(['obj_b']);
  assert.deepEqual(useCanvasStore.getState().orderedIds, ['obj_a', 'obj_c', 'obj_b']);

  // Send obj_b backward: [a, c, b] -> [a, b, c]
  store.sendBackward(['obj_b']);
  assert.deepEqual(useCanvasStore.getState().orderedIds, ['obj_a', 'b'.replace('b', 'obj_b'), 'obj_c']);

  // Multi-select sendToBack(['obj_b', 'obj_c']): [a, b, c] -> [b, c, a]
  store.sendToBack(['obj_b', 'obj_c']);
  assert.deepEqual(useCanvasStore.getState().orderedIds, ['obj_b', 'obj_c', 'obj_a']);

  // Undo restores previous order
  store.undo();
  assert.deepEqual(useCanvasStore.getState().orderedIds, ['obj_a', 'obj_b', 'obj_c']);
});

test('Part A: Duplicate, Copy/Paste, Delete, Style edits, Lock/Unlock, Group/Ungroup + Undo', () => {
  const store = useCanvasStore.getState();
  store.loadBoard(makeTestBoard());

  // Multi-select Color, Font, Size, Opacity
  store.setSelectedIds(['obj_a', 'obj_b']);
  store.updateSelectedObjects({ color: 'butter', font: 'mono', fontSize: 'lg', opacity: 0.75 });
  const s1 = useCanvasStore.getState();
  assert.equal((s1.objectsById['obj_a'] as { color: string }).color, 'butter');
  assert.equal((s1.objectsById['obj_b'] as { font: string }).font, 'mono');
  assert.equal(s1.objectsById['obj_b'].opacity, 0.75);

  // Undo style edit
  store.undo();
  assert.equal((useCanvasStore.getState().objectsById['obj_a'] as { color: string }).color, 'mint');

  // Group & Ungroup
  store.setSelectedIds(['obj_a', 'obj_b']);
  store.groupSelected();
  const grpA = useCanvasStore.getState().objectsById['obj_a'].groupId;
  const grpB = useCanvasStore.getState().objectsById['obj_b'].groupId;
  assert.ok(grpA && grpA === grpB);
  store.ungroupSelected();
  assert.equal(useCanvasStore.getState().objectsById['obj_a'].groupId, undefined);

  // Duplicate
  store.setSelectedIds(['obj_a', 'obj_b']);
  const dupIds = store.duplicateSelected();
  assert.equal(dupIds.length, 2);
  assert.deepEqual(useCanvasStore.getState().selectedIds, dupIds);
  assert.equal(useCanvasStore.getState().objectsById[dupIds[0]].x, 128);

  // Copy & Paste (exact same code path as Ctrl+C / Ctrl+V)
  store.setSelectedIds(['obj_c']);
  store.copySelected();
  const pastedIds = store.pasteClipboard();
  assert.equal(pastedIds.length, 1);
  assert.equal(useCanvasStore.getState().objectsById[pastedIds[0]].type, 'text');

  // Lock prevents deletion & edits; Unlock re-enables deletion
  store.setSelectedIds(['obj_a']);
  store.toggleLockSelected();
  assert.equal(useCanvasStore.getState().objectsById['obj_a'].locked, true);
  store.deleteSelected();
  assert.ok(useCanvasStore.getState().objectsById['obj_a'], 'Locked object should survive Delete');

  store.toggleLockSelected();
  assert.equal(useCanvasStore.getState().objectsById['obj_a'].locked, false);
  store.deleteSelected();
  assert.equal(useCanvasStore.getState().objectsById['obj_a'], undefined);

  // Undo restores deleted object
  store.undo();
  assert.ok(useCanvasStore.getState().objectsById['obj_a']);
});

// ---------------- PART D TESTS ----------------

test('Part D: All 10 pixel arts are 32x32, have 5 palettes, and split into 30 contiguous balanced regions', () => {
  assert.equal(PIXEL_ART_CATALOG.length, 10);
  const dirs: ReadonlyArray<[number, number]> = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  for (const art of PIXEL_ART_CATALOG) {
    assert.equal(art.grid.length, PIXEL_ART_SIZE, `${art.id} row count`);
    for (const row of art.grid) {
      assert.equal(row.length, PIXEL_ART_SIZE, `${art.id} col count`);
    }
    for (const pid of PALETTE_PRESET_IDS) {
      assert.ok(art.palettes[pid], `${art.id} missing palette ${pid}`);
    }

    const regionMap = getArtRegionMap(art.id);
    assert.equal(regionMap.regionCounts.length, PIXEL_ART_REGION_COUNT);
    const minPx = Math.min(...regionMap.regionCounts);
    const maxPx = Math.max(...regionMap.regionCounts);
    assert.ok(minPx >= 10, `${art.id} min region pixels too small: ${minPx}`);
    assert.ok(maxPx - minPx <= 10, `${art.id} region balance spread too high: ${minPx}..${maxPx}`);

    // Verify 4-connected contiguity for every single region 0..29
    for (let rid = 0; rid < PIXEL_ART_REGION_COUNT; rid += 1) {
      const cells: number[] = [];
      for (let r = 0; r < PIXEL_ART_SIZE; r += 1) {
        for (let c = 0; c < PIXEL_ART_SIZE; c += 1) {
          if (regionMap.regionGrid[r][c] === rid) {
            cells.push(r * PIXEL_ART_SIZE + c);
          }
        }
      }
      assert.ok(cells.length > 0, `${art.id} region ${rid} empty`);
      const cellSet = new Set(cells);
      const seen = new Set<number>([cells[0]]);
      const queue = [cells[0]];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        const cr = Math.floor(cur / PIXEL_ART_SIZE);
        const cc = cur % PIXEL_ART_SIZE;
        for (const [dr, dc] of dirs) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr >= 0 && nr < PIXEL_ART_SIZE && nc >= 0 && nc < PIXEL_ART_SIZE) {
            const k = nr * PIXEL_ART_SIZE + nc;
            if (cellSet.has(k) && !seen.has(k)) {
              seen.add(k);
              queue.push(k);
            }
          }
        }
      }
      assert.equal(seen.size, cells.length, `${art.id} region ${rid} not 4-connected`);
    }
  }

  const order1 = generateUnlockOrder(999);
  const order2 = generateUnlockOrder(999);
  assert.deepEqual(order1, order2);
  assert.equal(new Set(order1).size, 30);
  assert.equal(hexToGrayscaleHex('#FFFFFF').startsWith('#'), true);
});

// ---------------- PART C TESTS ----------------

test('Part C: Streak engine enforces idle pause, background tab, +10s cap, dedup, timezone rollover & idempotent unlock', () => {
  const tzLA = 'America/Los_Angeles';
  const tzTokyo = 'Asia/Tokyo';
  const utcTime = Date.UTC(2026, 2, 10, 6, 30, 0); // 2026-03-09 23:30 PDT vs 2026-03-10 15:30 JST
  assert.equal(getLocalDateKey(utcTime, tzLA), '2026-03-09');
  assert.equal(getLocalDateKey(utcTime, tzTokyo), '2026-03-10');

  const order = generateUnlockOrder(7);

  // Background tab paused
  const bgRes = evaluateHeartbeat({
    boardId: 'b1',
    timezone: 'UTC',
    beatId: 'beat1',
    serverNowMs: utcTime,
    interactedSinceLastBeat: true,
    tabVisible: false,
    lastInteractionAgeMs: 1000,
    goalMinutes: 15,
    currentDaySeconds: 100,
    currentDayGoalMet: false,
    currentDayRegionUnlockedId: null,
    lastBeatId: null,
    lastBeatAtMs: null,
    unlockedRegionIds: [],
    unlockOrder: order,
  });
  assert.equal(bgRes.accepted, false);
  assert.equal(bgRes.pausedReason, 'background_tab');
  assert.equal(bgRes.activeSeconds, 100);

  // Idle >= 60s paused
  const idleRes = evaluateHeartbeat({
    boardId: 'b1',
    timezone: 'UTC',
    beatId: 'beat1',
    serverNowMs: utcTime,
    interactedSinceLastBeat: true,
    tabVisible: true,
    lastInteractionAgeMs: 61_000,
    goalMinutes: 15,
    currentDaySeconds: 100,
    currentDayGoalMet: false,
    currentDayRegionUnlockedId: null,
    lastBeatId: null,
    lastBeatAtMs: null,
    unlockedRegionIds: [],
    unlockOrder: order,
  });
  assert.equal(idleRes.accepted, false);
  assert.equal(idleRes.pausedReason, 'idle');

  // Duplicate beat rejected
  const dupRes = evaluateHeartbeat({
    boardId: 'b1',
    timezone: 'UTC',
    beatId: 'beat1',
    serverNowMs: utcTime,
    interactedSinceLastBeat: true,
    tabVisible: true,
    lastInteractionAgeMs: 2000,
    goalMinutes: 15,
    currentDaySeconds: 100,
    currentDayGoalMet: false,
    currentDayRegionUnlockedId: null,
    lastBeatId: 'beat1',
    lastBeatAtMs: utcTime - 10_000,
    unlockedRegionIds: [],
    unlockOrder: order,
  });
  assert.equal(dupRes.duplicate, true);
  assert.equal(dupRes.deltaSeconds, 0);

  // Caps at +10s and unlocks exactly 1 region idempotently when meeting 15m (900s) goal
  const goalHit = evaluateHeartbeat({
    boardId: 'b1',
    timezone: 'UTC',
    beatId: 'beat_hit',
    serverNowMs: utcTime,
    interactedSinceLastBeat: true,
    tabVisible: true,
    lastInteractionAgeMs: 1000,
    goalMinutes: 15,
    currentDaySeconds: 892,
    currentDayGoalMet: false,
    currentDayRegionUnlockedId: null,
    lastBeatId: 'beat_prev',
    lastBeatAtMs: utcTime - 45_000, // even if 45s elapsed, capped at +10s!
    previousDateKey: '2026-03-10',
    unlockedRegionIds: [],
    unlockOrder: order,
  });
  assert.equal(goalHit.accepted, true);
  assert.equal(goalHit.deltaSeconds, MAX_HEARTBEAT_DELTA_SECONDS);
  assert.equal(goalHit.activeSeconds, 902);
  assert.equal(goalHit.goalMet, true);
  assert.equal(goalHit.newlyMetGoal, true);
  assert.equal(goalHit.newlyUnlockedRegionId, order[0]);
  assert.deepEqual(goalHit.unlockedRegionIds, [order[0]]);

  // Second heartbeat same day does NOT unlock a second region
  const secondHit = evaluateHeartbeat({
    boardId: 'b1',
    timezone: 'UTC',
    beatId: 'beat_after',
    serverNowMs: utcTime + 10_000,
    interactedSinceLastBeat: true,
    tabVisible: true,
    lastInteractionAgeMs: 500,
    goalMinutes: 15,
    currentDaySeconds: 902,
    currentDayGoalMet: true,
    currentDayRegionUnlockedId: order[0],
    lastBeatId: 'beat_hit',
    lastBeatAtMs: utcTime,
    previousDateKey: '2026-03-10',
    unlockedRegionIds: [order[0]],
    unlockOrder: order,
  });
  assert.equal(secondHit.newlyMetGoal, false);
  assert.equal(secondHit.newlyUnlockedRegionId, null);
  assert.deepEqual(secondHit.unlockedRegionIds, [order[0]]);

  // Midnight rollover resets seconds & promotes pendingGoalMinutes
  const rollover = evaluateHeartbeat({
    boardId: 'b1',
    timezone: 'UTC',
    beatId: 'beat_next_day',
    serverNowMs: Date.UTC(2026, 2, 11, 0, 5, 0),
    interactedSinceLastBeat: true,
    tabVisible: true,
    lastInteractionAgeMs: 1000,
    goalMinutes: 15,
    pendingGoalMinutes: 30,
    currentDaySeconds: 912,
    currentDayGoalMet: true,
    currentDayRegionUnlockedId: order[0],
    lastBeatId: 'beat_after',
    lastBeatAtMs: Date.UTC(2026, 2, 10, 23, 59, 0),
    previousDateKey: '2026-03-10',
    unlockedRegionIds: [order[0]],
    unlockOrder: order,
  });
  assert.equal(rollover.rolledOverDay, true);
  assert.equal(rollover.activeSeconds, 10);
  assert.equal(rollover.effectiveGoalMinutes, 30);
  assert.equal(rollover.promotedPendingGoal, true);

  // Gentle streak summary resets currentStreak after missed days, preserves totalColoredDays
  const summary = computeBoardStreakSummary(
    [
      { localDate: '2026-03-01', goalMet: true },
      { localDate: '2026-03-02', goalMet: true },
      { localDate: '2026-03-03', goalMet: true },
      // 2026-03-04 missed
      { localDate: '2026-03-05', goalMet: true },
    ],
    '2026-03-07',
  );
  assert.equal(summary.currentStreak, 0);
  assert.equal(summary.longestStreak, 3);
  assert.equal(summary.totalColoredDays, 4);
});

test('Part C: Express /api/streak/heartbeat endpoint caps +10s and unlocks idempotently', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;

  try {
    const order = generateUnlockOrder(55);
    const res1 = await fetch(`http://127.0.0.1:${port}/api/streak/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ownerId: 'user_test',
        boardId: 'board_http_1',
        timezone: 'UTC',
        beatId: 'http_beat_1',
        interactedSinceLastBeat: true,
        tabVisible: true,
        lastInteractionAgeMs: 1000,
        goalMinutes: 15,
        currentDaySeconds: 895,
        currentDayGoalMet: false,
        currentDayRegionUnlockedId: null,
        unlockedRegionIds: [],
        unlockOrder: order,
      }),
    });
    assert.equal(res1.status, 200);
    const json1 = (await res1.json()) as {
      accepted: boolean;
      deltaSeconds: number;
      activeSeconds: number;
      goalMet: boolean;
      newlyUnlockedRegionId: number | null;
    };
    assert.equal(json1.accepted, true);
    assert.equal(json1.deltaSeconds, 10);
    assert.equal(json1.activeSeconds, 905);
    assert.equal(json1.goalMet, true);
    assert.equal(json1.newlyUnlockedRegionId, order[0]);

    // Immediate duplicate beat rejected
    const res2 = await fetch(`http://127.0.0.1:${port}/api/streak/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ownerId: 'user_test',
        boardId: 'board_http_1',
        timezone: 'UTC',
        beatId: 'http_beat_1',
        interactedSinceLastBeat: true,
        tabVisible: true,
        lastInteractionAgeMs: 1000,
        goalMinutes: 15,
        currentDaySeconds: 905,
        currentDayGoalMet: true,
        currentDayRegionUnlockedId: order[0],
        unlockedRegionIds: [order[0]],
        unlockOrder: order,
      }),
    });
    const json2 = (await res2.json()) as { duplicate: boolean; deltaSeconds: number };
    assert.equal(json2.duplicate, true);
    assert.equal(json2.deltaSeconds, 0);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
