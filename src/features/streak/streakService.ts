import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import type { DailyGoalMinutes } from '../boards/types.ts';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase.ts';
import {
  buildActivityDayDocId,
  evaluateHeartbeat,
  getLocalDateKey,
  type ActivityDayRecord,
  type HeartbeatEvaluationResult,
} from './streakEngine.ts';

const ACTIVITY_COLLECTION = 'activity_days';
const STREAK_DB_NAME = 'sarlote-streak-db';
const STREAK_DB_VERSION = 1;
const ACTIVITY_STORE = 'activity_days';

function openStreakDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(STREAK_DB_NAME, STREAK_DB_VERSION);
    req.onupgradeneeded = () => {
      const idb = req.result;
      if (!idb.objectStoreNames.contains(ACTIVITY_STORE)) {
        idb.createObjectStore(ACTIVITY_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open streak IndexedDB'));
  });
}

async function idbGetAllActivityDays(): Promise<ActivityDayRecord[]> {
  try {
    const idb = await openStreakDb();
    return await new Promise((resolve, reject) => {
      const tx = idb.transaction(ACTIVITY_STORE, 'readonly');
      const req = tx.objectStore(ACTIVITY_STORE).getAll();
      req.onsuccess = () => resolve((req.result as ActivityDayRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function idbPutActivityDay(record: ActivityDayRecord): Promise<void> {
  try {
    const idb = await openStreakDb();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(ACTIVITY_STORE, 'readwrite');
      tx.objectStore(ACTIVITY_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore private browsing IndexedDB limits
  }
}

function toActivityDayRecord(
  id: string,
  data: Record<string, unknown>,
): ActivityDayRecord {
  const goalRaw = data['goalMinutes'];
  const goalMinutes: DailyGoalMinutes =
    goalRaw === 30 || goalRaw === 60 ? goalRaw : 15;
  return {
    id,
    ownerId: String(data['ownerId'] ?? 'guest'),
    boardId: String(data['boardId'] ?? ''),
    localDate: String(data['localDate'] ?? ''),
    activeSeconds: typeof data['activeSeconds'] === 'number' ? data['activeSeconds'] : 0,
    goalMinutes,
    goalMet: Boolean(data['goalMet']),
    regionUnlockedId:
      typeof data['regionUnlockedId'] === 'number' ? data['regionUnlockedId'] : null,
    lastBeatId: String(data['lastBeatId'] ?? ''),
    lastBeatAtMs:
      typeof data['lastBeatAtMs'] === 'number' ? data['lastBeatAtMs'] : Date.now(),
    updatedAtMs:
      typeof data['updatedAtMs'] === 'number' ? data['updatedAtMs'] : Date.now(),
  };
}

export async function loadUserActivityDays(
  ownerId: string | null,
): Promise<ActivityDayRecord[]> {
  const ownerKey = ownerId ?? 'guest';
  const localAll = (await idbGetAllActivityDays()).filter(
    (d) => d.ownerId === ownerKey,
  );
  if (!ownerId || ownerId === 'guest') {
    return localAll;
  }

  try {
    const q = query(
      collection(db, ACTIVITY_COLLECTION),
      where('ownerId', '==', ownerId),
      limit(400),
    );
    const snap = await getDocs(q);
    const merged = new Map<string, ActivityDayRecord>();
    for (const row of localAll) merged.set(row.id, row);
    snap.docs.forEach((docSnap) => {
      const remote = toActivityDayRecord(docSnap.id, docSnap.data());
      const existing = merged.get(remote.id);
      if (!existing || remote.activeSeconds >= existing.activeSeconds) {
        merged.set(remote.id, remote);
      }
    });
    const list = Array.from(merged.values());
    await Promise.all(list.map((r) => idbPutActivityDay(r)));
    return list;
  } catch {
    return localAll;
  }
}

export async function loadBoardActivityDays(
  ownerId: string | null,
  boardId: string,
): Promise<ActivityDayRecord[]> {
  const ownerKey = ownerId ?? 'guest';
  const localRows = (await idbGetAllActivityDays()).filter(
    (d) => d.ownerId === ownerKey && d.boardId === boardId,
  );
  if (!ownerId || ownerId === 'guest') {
    return localRows;
  }

  try {
    const q = query(
      collection(db, ACTIVITY_COLLECTION),
      where('ownerId', '==', ownerId),
      where('boardId', '==', boardId),
      limit(90),
    );
    const snap = await getDocs(q);
    const merged = new Map<string, ActivityDayRecord>();
    for (const r of localRows) merged.set(r.id, r);
    snap.docs.forEach((docSnap) => {
      const remote = toActivityDayRecord(docSnap.id, docSnap.data());
      const existing = merged.get(remote.id);
      if (!existing || remote.activeSeconds >= existing.activeSeconds) {
        merged.set(remote.id, remote);
      }
    });
    const result = Array.from(merged.values());
    await Promise.all(result.map((r) => idbPutActivityDay(r)));
    return result;
  } catch {
    return localRows;
  }
}

export async function persistActivityDay(record: ActivityDayRecord): Promise<void> {
  await idbPutActivityDay(record);
  if (record.ownerId === 'guest') return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const path = `${ACTIVITY_COLLECTION}/${record.id}`;
  try {
    await setDoc(
      doc(db, ACTIVITY_COLLECTION, record.id),
      {
        ownerId: record.ownerId,
        boardId: record.boardId,
        localDate: record.localDate,
        activeSeconds: Math.min(86_400, Math.max(0, Math.floor(record.activeSeconds))),
        goalMinutes: record.goalMinutes,
        goalMet: record.goalMet,
        regionUnlockedId: record.regionUnlockedId,
        lastBeatId: record.lastBeatId.slice(0, 128),
        lastBeatAtMs: record.lastBeatAtMs,
        updatedAtMs: record.updatedAtMs,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface SendHeartbeatParams {
  ownerId: string;
  boardId: string;
  timezone: string;
  beatId: string;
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
  previousDateKey: string | null;
  unlockedRegionIds: number[];
  unlockOrder: number[];
}

export async function sendStreakHeartbeat(
  params: SendHeartbeatParams,
): Promise<HeartbeatEvaluationResult> {
  try {
    const res = await fetch('/api/streak/heartbeat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ownerId: params.ownerId,
        boardId: params.boardId,
        timezone: params.timezone,
        beatId: params.beatId,
        interactedSinceLastBeat: params.interactedSinceLastBeat,
        tabVisible: params.tabVisible,
        lastInteractionAgeMs: params.lastInteractionAgeMs,
        goalMinutes: params.goalMinutes,
        pendingGoalMinutes: params.pendingGoalMinutes,
        currentDaySeconds: params.currentDaySeconds,
        currentDayGoalMet: params.currentDayGoalMet,
        currentDayRegionUnlockedId: params.currentDayRegionUnlockedId,
        unlockedRegionIds: params.unlockedRegionIds,
        unlockOrder: params.unlockOrder,
      }),
    });
    if (res.ok) {
      return (await res.json()) as HeartbeatEvaluationResult;
    }
  } catch {
    // Offline or server unavailable: evaluate cleanly with authoritative pure rules
  }

  return evaluateHeartbeat({
    ...params,
    serverNowMs: Date.now(),
  });
}

export function getTodayRecordForBoard(
  days: ActivityDayRecord[],
  ownerId: string,
  boardId: string,
  timezone: string,
): ActivityDayRecord {
  const today = getLocalDateKey(Date.now(), timezone);
  const id = buildActivityDayDocId(ownerId, boardId, today);
  const found = days.find((d) => d.id === id || d.localDate === today);
  if (found) return found;
  return {
    id,
    ownerId,
    boardId,
    localDate: today,
    activeSeconds: 0,
    goalMinutes: 15,
    goalMet: false,
    regionUnlockedId: null,
    lastBeatId: '',
    lastBeatAtMs: 0,
    updatedAtMs: Date.now(),
  };
}
