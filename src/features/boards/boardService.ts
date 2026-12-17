import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase.ts';
import type { ColorMode, ThemeId } from '../../lib/schemas.ts';
import { PIXEL_ART_REGION_COUNT } from '../streak/pixelArtData.ts';
import { generateUnlockOrder } from '../streak/regionPartitioner.ts';
import {
  createStarterSnapshot,
  idbDeleteBoard,
  idbGetAllBoards,
  idbGetBoard,
  idbGetPendingBoards,
  idbPutBoard,
} from './offlineStore.ts';
import {
  BoardTitleSchema,
  CameraSchema,
  MotivationTextSchema,
  type BackgroundPattern,
  type BoardRecord,
  type CanvasObject,
  type CanvasSnapshot,
  type DailyGoalMinutes,
} from './types.ts';

const BOARDS_COLLECTION = 'boards';

function generateBoardId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `board_${Date.now().toString(36)}_${rand}`;
}

function normalizeGoal(val: unknown): DailyGoalMinutes {
  return val === 30 || val === 60 ? val : 15;
}

function normalizeRegionArray(val: unknown): number[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < PIXEL_ART_REGION_COUNT)
    .slice(0, PIXEL_ART_REGION_COUNT);
}

function sanitizeSnapshotForFirestore(snapshot: CanvasSnapshot): CanvasSnapshot {
  const safeCam = CameraSchema.parse(snapshot.camera);
  const safeObjects = snapshot.objects.slice(0, 500).map((obj) => {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v !== undefined) clean[k] = v;
    }
    return clean;
  });
  return {
    camera: {
      x: Math.round(safeCam.x * 100) / 100,
      y: Math.round(safeCam.y * 100) / 100,
      zoom: Math.round(safeCam.zoom * 1000) / 1000,
    },
    objects: safeObjects as unknown as CanvasObject[],
  };
}

function toBoardRecord(id: string, data: Record<string, unknown>): BoardRecord {
  const updatedAtRaw = data['updatedAt'];
  const updatedAtMs =
    updatedAtRaw instanceof Timestamp
      ? updatedAtRaw.toMillis()
      : typeof updatedAtRaw === 'number'
        ? updatedAtRaw
        : Date.now();

  const rawSnapshot = (data['canvasSnapshot'] as CanvasSnapshot | undefined) ?? {
    camera: { x: 0, y: 0, zoom: 1 },
    objects: [],
  };

  const artSeed = typeof data['artSeed'] === 'number' ? data['artSeed'] : 1;
  const rawOrder = normalizeRegionArray(data['unlockOrder']);
  const unlockOrder =
    rawOrder.length === PIXEL_ART_REGION_COUNT
      ? rawOrder
      : generateUnlockOrder(artSeed);

  const pendingRaw = data['pendingGoalMinutes'];
  const pendingGoalMinutes =
    pendingRaw === 15 || pendingRaw === 30 || pendingRaw === 60
      ? pendingRaw
      : undefined;

  return {
    id,
    ownerId: String(data['ownerId'] ?? ''),
    workspaceId: String(data['workspaceId'] ?? ''),
    title: String(data['title'] ?? 'Untitled Board'),
    coverColor: String(data['coverColor'] ?? '#C7F5DC'),
    coverEmoji: String(data['coverEmoji'] ?? ''),
    themeId: (data['themeId'] as ThemeId) ?? 'matcha',
    colorMode: (data['colorMode'] as ColorMode) ?? 'light',
    backgroundPattern: (data['backgroundPattern'] as BackgroundPattern) ?? 'dots',
    backgroundColor: String(data['backgroundColor'] ?? ''),
    dailyGoalMinutes: normalizeGoal(data['dailyGoalMinutes']),
    pendingGoalMinutes,
    artId: String(data['artId'] ?? 'cat'),
    paletteId: String(data['paletteId'] ?? 'original'),
    artSeed,
    unlockedRegionIds: normalizeRegionArray(data['unlockedRegionIds']),
    unlockOrder,
    completedAtMs: typeof data['completedAtMs'] === 'number' ? data['completedAtMs'] : null,
    motivationText: String(data['motivationText'] ?? ''),
    canvasSnapshot: {
      camera: rawSnapshot.camera ?? { x: 0, y: 0, zoom: 1 },
      objects: Array.isArray(rawSnapshot.objects) ? rawSnapshot.objects : [],
    },
    objectCount: typeof data['objectCount'] === 'number' ? data['objectCount'] : 0,
    updatedAtMs,
    pendingSync: false,
  };
}

export async function listUserBoards(
  ownerId: string | null,
  workspaceId: string | null,
  fallbackTheme: ThemeId,
  fallbackMode: ColorMode,
): Promise<BoardRecord[]> {
  const ownerKey = ownerId ?? 'guest';
  const localBoards = await idbGetAllBoards(ownerKey);

  if (!ownerId || !workspaceId) {
    if (localBoards.length > 0) {
      return localBoards.map((b) => ({
        ...b,
        dailyGoalMinutes: b.dailyGoalMinutes ?? 15,
        artId: b.artId ?? 'cat',
        paletteId: b.paletteId ?? 'original',
        artSeed: b.artSeed ?? 1,
        unlockedRegionIds: b.unlockedRegionIds ?? [],
        unlockOrder:
          b.unlockOrder?.length === PIXEL_ART_REGION_COUNT
            ? b.unlockOrder
            : generateUnlockOrder(b.artSeed ?? 1),
      }));
    }
    const starterSeed = 42;
    const starter: BoardRecord = {
      id: 'board_guest_starter',
      ownerId: 'guest',
      workspaceId: 'guest_ws',
      title: 'My First Study Desk',
      coverColor: '#C7F5DC',
      coverEmoji: '🌿',
      themeId: fallbackTheme,
      colorMode: fallbackMode,
      backgroundPattern: 'dots',
      backgroundColor: '',
      dailyGoalMinutes: 15,
      artId: 'cat',
      paletteId: 'original',
      artSeed: starterSeed,
      unlockedRegionIds: [],
      unlockOrder: generateUnlockOrder(starterSeed),
      completedAtMs: null,
      motivationText: '',
      canvasSnapshot: createStarterSnapshot(),
      objectCount: 6,
      updatedAtMs: Date.now(),
    };
    await idbPutBoard(starter);
    return [starter];
  }

  try {
    const q = query(
      collection(db, BOARDS_COLLECTION),
      where('ownerId', '==', ownerId),
      limit(50),
    );
    const snap = await getDocs(q);

    if (snap.empty && localBoards.length === 0) {
      const created = await createUserBoard({
        ownerId,
        workspaceId,
        title: 'My First Study Desk',
        coverColor: '#C7F5DC',
        coverEmoji: '🌿',
        themeId: fallbackTheme,
        colorMode: fallbackMode,
        dailyGoalMinutes: 15,
        artId: 'cat',
        paletteId: 'original',
        snapshot: createStarterSnapshot(),
      });
      return [created];
    }

    const remoteMap = new Map<string, BoardRecord>();
    snap.docs.forEach((docSnap) => {
      remoteMap.set(docSnap.id, toBoardRecord(docSnap.id, docSnap.data()));
    });

    for (const local of localBoards) {
      const remote = remoteMap.get(local.id);
      if (local.pendingSync && (!remote || local.updatedAtMs >= remote.updatedAtMs)) {
        remoteMap.set(local.id, local);
      }
    }

    const merged = Array.from(remoteMap.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    await Promise.all(merged.map((b) => idbPutBoard(b)));
    return merged;
  } catch (error) {
    if (localBoards.length > 0) {
      return localBoards;
    }
    handleFirestoreError(error, OperationType.LIST, BOARDS_COLLECTION);
  }
}

export async function loadBoardById(
  boardId: string,
  ownerId: string | null,
): Promise<BoardRecord | null> {
  const local = await idbGetBoard(boardId);
  if (!ownerId) return local;
  if (local?.pendingSync) return local;

  const path = `${BOARDS_COLLECTION}/${boardId}`;
  try {
    const snap = await getDoc(doc(db, BOARDS_COLLECTION, boardId));
    if (!snap.exists()) return local;
    const record = toBoardRecord(snap.id, snap.data());
    await idbPutBoard(record);
    return record;
  } catch (error) {
    if (local) return local;
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserBoard(params: {
  ownerId: string | null;
  workspaceId: string | null;
  title: string;
  coverColor?: string;
  coverEmoji?: string;
  themeId: ThemeId;
  colorMode: ColorMode;
  backgroundPattern?: BackgroundPattern;
  backgroundColor?: string;
  dailyGoalMinutes?: DailyGoalMinutes;
  artId?: string;
  paletteId?: string;
  snapshot?: CanvasSnapshot;
}): Promise<BoardRecord> {
  const validTitle = BoardTitleSchema.parse(params.title);
  const id = generateBoardId();
  const snapshot = sanitizeSnapshotForFirestore(
    params.snapshot ?? { camera: { x: 80, y: 60, zoom: 1 }, objects: [] },
  );
  const artSeed = Math.floor(Math.random() * 1_000_000) + 1;
  const unlockOrder = generateUnlockOrder(artSeed);
  const dailyGoalMinutes = params.dailyGoalMinutes ?? 15;
  const artId = params.artId ?? 'cat';
  const paletteId = params.paletteId ?? 'original';
  const coverColor = (params.coverColor ?? '#C7F5DC').slice(0, 32);
  const coverEmoji = (params.coverEmoji ?? '').slice(0, 16);

  const record: BoardRecord = {
    id,
    ownerId: params.ownerId ?? 'guest',
    workspaceId: params.workspaceId ?? 'guest_ws',
    title: validTitle,
    coverColor,
    coverEmoji,
    themeId: params.themeId,
    colorMode: params.colorMode,
    backgroundPattern: params.backgroundPattern ?? 'dots',
    backgroundColor: params.backgroundColor ?? '',
    dailyGoalMinutes,
    pendingGoalMinutes: dailyGoalMinutes,
    artId,
    paletteId,
    artSeed,
    unlockedRegionIds: [],
    unlockOrder,
    completedAtMs: null,
    motivationText: '',
    canvasSnapshot: snapshot,
    objectCount: snapshot.objects.length,
    updatedAtMs: Date.now(),
    pendingSync: false,
  };

  if (!params.ownerId || !params.workspaceId) {
    await idbPutBoard(record);
    return record;
  }

  const path = `${BOARDS_COLLECTION}/${id}`;
  try {
    await setDoc(doc(db, BOARDS_COLLECTION, id), {
      ownerId: params.ownerId,
      workspaceId: params.workspaceId,
      title: validTitle,
      coverColor,
      coverEmoji,
      themeId: record.themeId,
      colorMode: record.colorMode,
      backgroundPattern: record.backgroundPattern,
      backgroundColor: record.backgroundColor,
      dailyGoalMinutes,
      pendingGoalMinutes: dailyGoalMinutes,
      artId,
      paletteId,
      artSeed,
      unlockedRegionIds: [],
      unlockOrder,
      completedAtMs: null,
      motivationText: '',
      canvasSnapshot: snapshot,
      objectCount: snapshot.objects.length,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await idbPutBoard(record);
    return record;
  } catch (error) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const offlineRecord = { ...record, pendingSync: true };
      await idbPutBoard(offlineRecord);
      return offlineRecord;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveBoardSnapshot(board: BoardRecord): Promise<{ status: 'saved' | 'offline' }> {
  const validTitle = BoardTitleSchema.parse(board.title);
  const validMotivation = MotivationTextSchema.parse(board.motivationText ?? '');
  const safeSnapshot = sanitizeSnapshotForFirestore(board.canvasSnapshot);
  const safeGoal = normalizeGoal(board.dailyGoalMinutes);
  const safePendingGoal = normalizeGoal(board.pendingGoalMinutes ?? safeGoal);

  const updatedBoard: BoardRecord = {
    ...board,
    title: validTitle,
    motivationText: validMotivation,
    dailyGoalMinutes: safeGoal,
    pendingGoalMinutes: safePendingGoal,
    canvasSnapshot: safeSnapshot,
    objectCount: safeSnapshot.objects.length,
    updatedAtMs: Date.now(),
    pendingSync: false,
  };

  if (board.ownerId === 'guest') {
    await idbPutBoard(updatedBoard);
    return { status: 'saved' };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    await idbPutBoard({ ...updatedBoard, pendingSync: true });
    return { status: 'offline' };
  }

  const path = `${BOARDS_COLLECTION}/${board.id}`;
  try {
    await updateDoc(doc(db, BOARDS_COLLECTION, board.id), {
      title: validTitle,
      coverColor: (board.coverColor ?? '#C7F5DC').slice(0, 32),
      coverEmoji: (board.coverEmoji ?? '').slice(0, 16),
      themeId: board.themeId,
      colorMode: board.colorMode,
      backgroundPattern: board.backgroundPattern,
      backgroundColor: board.backgroundColor.slice(0, 32),
      dailyGoalMinutes: safeGoal,
      pendingGoalMinutes: safePendingGoal,
      artId: board.artId.slice(0, 32),
      paletteId: board.paletteId.slice(0, 32),
      unlockedRegionIds: normalizeRegionArray(board.unlockedRegionIds),
      completedAtMs: board.completedAtMs ?? null,
      motivationText: validMotivation,
      canvasSnapshot: safeSnapshot,
      objectCount: safeSnapshot.objects.length,
      updatedAt: serverTimestamp(),
    });
    await idbPutBoard(updatedBoard);
    return { status: 'saved' };
  } catch (error) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await idbPutBoard({ ...updatedBoard, pendingSync: true });
      return { status: 'offline' };
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function duplicateUserBoard(
  source: BoardRecord,
  ownerId: string | null,
  workspaceId: string | null,
): Promise<BoardRecord> {
  return createUserBoard({
    ownerId,
    workspaceId,
    title: `${source.title} (Copy)`.slice(0, 80),
    coverColor: source.coverColor,
    coverEmoji: source.coverEmoji,
    themeId: source.themeId,
    colorMode: source.colorMode,
    backgroundPattern: source.backgroundPattern,
    backgroundColor: source.backgroundColor,
    dailyGoalMinutes: source.dailyGoalMinutes,
    artId: source.artId,
    paletteId: source.paletteId,
    snapshot: source.canvasSnapshot,
  });
}

export async function deleteUserBoard(boardId: string, ownerId: string | null): Promise<void> {
  await idbDeleteBoard(boardId);
  if (!ownerId) return;
  const path = `${BOARDS_COLLECTION}/${boardId}`;
  try {
    await deleteDoc(doc(db, BOARDS_COLLECTION, boardId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function flushPendingBoardSync(ownerId: string): Promise<number> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;
  const pending = await idbGetPendingBoards(ownerId);
  let syncedCount = 0;
  for (const board of pending) {
    try {
      const res = await saveBoardSnapshot(board);
      if (res.status === 'saved') syncedCount += 1;
    } catch {
      // Keep queued if sync fails
    }
  }
  return syncedCount;
}
