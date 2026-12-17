import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase.ts';
import {
  DeadlineCreateSchema,
  DeadlineUpdateSchema,
  type DeadlineCreateInput,
  type DeadlineRecord,
  type DeadlineStatus,
  type DeadlineUpdateInput,
  type RemindOption,
} from './types.ts';

const DEADLINES_COLLECTION = 'deadlines';
const DEADLINES_DB_NAME = 'sarlote-deadlines-db';
const DEADLINES_DB_VERSION = 1;
const DEADLINES_STORE = 'deadlines';

function openDeadlinesDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DEADLINES_DB_NAME, DEADLINES_DB_VERSION);
    req.onupgradeneeded = () => {
      const idb = req.result;
      if (!idb.objectStoreNames.contains(DEADLINES_STORE)) {
        idb.createObjectStore(DEADLINES_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open deadlines IndexedDB'));
  });
}

async function idbGetAllDeadlines(ownerKey: string): Promise<DeadlineRecord[]> {
  try {
    const idb = await openDeadlinesDb();
    return await new Promise((resolve, reject) => {
      const tx = idb.transaction(DEADLINES_STORE, 'readonly');
      const req = tx.objectStore(DEADLINES_STORE).getAll();
      req.onsuccess = () => {
        const all = (req.result as DeadlineRecord[]) ?? [];
        resolve(all.filter((d) => d.ownerId === ownerKey));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function idbPutDeadline(record: DeadlineRecord): Promise<void> {
  try {
    const idb = await openDeadlinesDb();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(DEADLINES_STORE, 'readwrite');
      tx.objectStore(DEADLINES_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore IndexedDB limits
  }
}

async function idbDeleteDeadline(id: string): Promise<void> {
  try {
    const idb = await openDeadlinesDb();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(DEADLINES_STORE, 'readwrite');
      tx.objectStore(DEADLINES_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore IndexedDB limits
  }
}

function toDeadlineRecord(id: string, data: Record<string, unknown>): DeadlineRecord {
  const statusRaw = data['status'];
  const status: DeadlineStatus =
    statusRaw === 'in_progress' || statusRaw === 'done' ? statusRaw : 'todo';
  const remindRaw = data['remindOption'];
  const remindOption: RemindOption =
    remindRaw === 'none' || remindRaw === '1h' || remindRaw === '1d'
      ? remindRaw
      : 'at_due';

  const toMs = (val: unknown, fallback: number | null): number | null => {
    if (val instanceof Timestamp) return val.toMillis();
    if (typeof val === 'number') return val;
    return fallback;
  };

  const now = Date.now();
  return {
    id,
    boardId: String(data['boardId'] ?? ''),
    ownerId: String(data['ownerId'] ?? 'guest'),
    title: String(data['title'] ?? ''),
    note: String(data['note'] ?? ''),
    dueAt: toMs(data['dueAt'], now) ?? now,
    hasTime: Boolean(data['hasTime']),
    status,
    linkedObjectId:
      typeof data['linkedObjectId'] === 'string' && data['linkedObjectId']
        ? data['linkedObjectId']
        : null,
    remindOption,
    completedAt: toMs(data['completedAt'], null),
    createdAt: toMs(data['createdAt'], now) ?? now,
    updatedAt: toMs(data['updatedAt'], now) ?? now,
    pendingSync: false,
  };
}

export function generateDeadlineId(): string {
  return `dl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export async function listUserDeadlines(
  ownerId: string | null,
): Promise<DeadlineRecord[]> {
  const ownerKey = ownerId ?? 'guest';
  const local = await idbGetAllDeadlines(ownerKey);
  if (!ownerId || ownerId === 'guest') {
    return local;
  }

  try {
    const q = query(
      collection(db, DEADLINES_COLLECTION),
      where('ownerId', '==', ownerId),
      limit(400),
    );
    const snap = await getDocs(q);
    const map = new Map<string, DeadlineRecord>();
    snap.docs.forEach((docSnap) => {
      map.set(docSnap.id, toDeadlineRecord(docSnap.id, docSnap.data()));
    });

    for (const row of local) {
      const remote = map.get(row.id);
      if (row.pendingSync && (!remote || row.updatedAt >= remote.updatedAt)) {
        map.set(row.id, row);
      }
    }

    const merged = Array.from(map.values());
    await Promise.all(merged.map((d) => idbPutDeadline(d)));
    return merged;
  } catch (error) {
    if (local.length > 0) return local;
    handleFirestoreError(error, OperationType.LIST, DEADLINES_COLLECTION);
  }
}

export async function createDeadlineDoc(
  ownerId: string | null,
  input: DeadlineCreateInput,
  explicitId?: string,
): Promise<DeadlineRecord> {
  const valid = DeadlineCreateSchema.parse(input);
  const id = explicitId ?? generateDeadlineId();
  const now = Date.now();
  const ownerKey = ownerId ?? 'guest';

  const record: DeadlineRecord = {
    id,
    boardId: valid.boardId,
    ownerId: ownerKey,
    title: valid.title,
    note: valid.note,
    dueAt: Math.round(valid.dueAt),
    hasTime: valid.hasTime,
    status: valid.status,
    linkedObjectId: valid.linkedObjectId,
    remindOption: valid.remindOption,
    completedAt: valid.status === 'done' ? now : null,
    createdAt: now,
    updatedAt: now,
    pendingSync: false,
  };

  if (!ownerId || ownerId === 'guest') {
    await idbPutDeadline(record);
    return record;
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const offlineRec = { ...record, pendingSync: true };
    await idbPutDeadline(offlineRec);
    return offlineRec;
  }

  const path = `${DEADLINES_COLLECTION}/${id}`;
  try {
    await setDoc(doc(db, DEADLINES_COLLECTION, id), {
      boardId: record.boardId,
      ownerId: record.ownerId,
      title: record.title,
      note: record.note,
      dueAt: record.dueAt,
      hasTime: record.hasTime,
      status: record.status,
      linkedObjectId: record.linkedObjectId,
      remindOption: record.remindOption,
      completedAt: record.completedAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await idbPutDeadline(record);
    return record;
  } catch (error) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const offlineRec = { ...record, pendingSync: true };
      await idbPutDeadline(offlineRec);
      return offlineRec;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDeadlineDoc(
  record: DeadlineRecord,
  patch: DeadlineUpdateInput,
): Promise<DeadlineRecord> {
  const valid = DeadlineUpdateSchema.parse(patch);
  const now = Date.now();
  const nextStatus = valid.status ?? record.status;
  const nextCompletedAt =
    valid.completedAt !== undefined
      ? valid.completedAt
      : nextStatus === 'done'
        ? record.completedAt ?? now
        : null;

  const updated: DeadlineRecord = {
    ...record,
    ...valid,
    status: nextStatus,
    completedAt: nextCompletedAt,
    updatedAt: now,
    pendingSync: false,
  };

  if (record.ownerId === 'guest') {
    await idbPutDeadline(updated);
    return updated;
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const offlineRec = { ...updated, pendingSync: true };
    await idbPutDeadline(offlineRec);
    return offlineRec;
  }

  const path = `${DEADLINES_COLLECTION}/${record.id}`;
  try {
    await updateDoc(doc(db, DEADLINES_COLLECTION, record.id), {
      title: updated.title,
      note: updated.note,
      dueAt: Math.round(updated.dueAt),
      hasTime: updated.hasTime,
      status: updated.status,
      linkedObjectId: updated.linkedObjectId,
      remindOption: updated.remindOption,
      completedAt: updated.completedAt,
      updatedAt: serverTimestamp(),
    });
    await idbPutDeadline(updated);
    return updated;
  } catch (error) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const offlineRec = { ...updated, pendingSync: true };
      await idbPutDeadline(offlineRec);
      return offlineRec;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDeadlineDoc(
  deadlineId: string,
  ownerId: string | null,
): Promise<void> {
  await idbDeleteDeadline(deadlineId);
  if (!ownerId || ownerId === 'guest') return;
  const path = `${DEADLINES_COLLECTION}/${deadlineId}`;
  try {
    await deleteDoc(doc(db, DEADLINES_COLLECTION, deadlineId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteDeadlinesForBoardDocs(
  boardId: string,
  ownerId: string | null,
  deadlines: DeadlineRecord[],
): Promise<void> {
  const targets = deadlines.filter((d) => d.boardId === boardId);
  await Promise.all(targets.map((d) => idbDeleteDeadline(d.id)));
  if (!ownerId || ownerId === 'guest' || targets.length === 0) return;

  try {
    const batch = writeBatch(db);
    for (const t of targets) {
      batch.delete(doc(db, DEADLINES_COLLECTION, t.id));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, DEADLINES_COLLECTION);
  }
}
