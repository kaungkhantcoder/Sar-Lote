import type { BoardRecord, CanvasObject, CanvasSnapshot } from './types.ts';

const DB_NAME = 'sarlote-boards-db';
const DB_VERSION = 1;
const BOARDS_STORE = 'boards';

function openBoardsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(BOARDS_STORE)) {
        db.createObjectStore(BOARDS_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function idbGetAllBoards(ownerKey: string): Promise<BoardRecord[]> {
  try {
    const db = await openBoardsDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(BOARDS_STORE, 'readonly');
      const store = tx.objectStore(BOARDS_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const all = (req.result as BoardRecord[]) ?? [];
        const filtered = all
          .filter((b) => b.ownerId === ownerKey)
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        resolve(filtered);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function idbGetBoard(boardId: string): Promise<BoardRecord | null> {
  try {
    const db = await openBoardsDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(BOARDS_STORE, 'readonly');
      const store = tx.objectStore(BOARDS_STORE);
      const req = store.get(boardId);
      req.onsuccess = () => resolve((req.result as BoardRecord | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function idbPutBoard(board: BoardRecord): Promise<void> {
  try {
    const db = await openBoardsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(BOARDS_STORE, 'readwrite');
      tx.objectStore(BOARDS_STORE).put(board);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore IndexedDB failures in private browsing
  }
}

export async function idbDeleteBoard(boardId: string): Promise<void> {
  try {
    const db = await openBoardsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(BOARDS_STORE, 'readwrite');
      tx.objectStore(BOARDS_STORE).delete(boardId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore IndexedDB failures
  }
}

export async function idbGetPendingBoards(ownerKey: string): Promise<BoardRecord[]> {
  const all = await idbGetAllBoards(ownerKey);
  return all.filter((b) => b.pendingSync);
}

export function createStarterSnapshot(): CanvasSnapshot {
  const objects: CanvasObject[] = [
    {
      id: 'obj_frame_welcome',
      type: 'frame',
      x: 100,
      y: 80,
      width: 680,
      height: 410,
      rotation: 0,
      zIndex: 1,
      title: 'Week 4 · Study Sprint',
      tintHex: 'rgba(31, 111, 84, 0.08)',
    },
    {
      id: 'obj_sticky_intro',
      type: 'sticky',
      x: 135,
      y: 145,
      width: 220,
      height: 205,
      rotation: -2,
      zIndex: 2,
      text: 'Welcome to Sar Lote!\n\nDrag me around, double-click to edit, or drop cute stickers from the tray below.',
      color: 'mint',
      decoration: 'tape',
      font: 'sans',
      fontSize: 'md',
    },
    {
      id: 'obj_checklist_prep',
      type: 'checklist',
      x: 390,
      y: 145,
      width: 240,
      height: 220,
      rotation: 1.5,
      zIndex: 3,
      title: 'Today’s study plan',
      color: 'butter',
      font: 'sans',
      items: [
        { id: 'c1', text: 'Skim chapter 4 summary', done: true },
        { id: 'c2', text: 'Practice 5 recall prompts', done: false },
        { id: 'c3', text: 'Highlight key formulas', done: false },
      ],
    },
    {
      id: 'obj_sticker_matcha',
      type: 'sticker',
      x: 655,
      y: 135,
      width: 105,
      height: 105,
      rotation: 7,
      zIndex: 4,
      stickerId: 'matcha',
    },
    {
      id: 'obj_shape_cloud',
      type: 'shape',
      x: 640,
      y: 280,
      width: 120,
      height: 100,
      rotation: 0,
      zIndex: 5,
      shapeKind: 'cloud',
      fillHex: '#FBCFE8',
      strokeHex: '#BE3060',
      label: 'Big idea',
      font: 'display',
    },
    {
      id: 'obj_conn_1',
      type: 'connector',
      x: 0,
      y: 0,
      width: 1,
      height: 1,
      rotation: 0,
      zIndex: 6,
      fromId: 'obj_checklist_prep',
      toId: 'obj_shape_cloud',
      fromPoint: { x: 630, y: 255 },
      toPoint: { x: 640, y: 330 },
      strokeHex: '#1F6F54',
      curved: true,
    },
  ];

  return {
    camera: { x: 80, y: 50, zoom: 1 },
    objects,
  };
}
