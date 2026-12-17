import { create } from 'zustand';
import type { ColorMode, StickyColor, ThemeId } from '../../lib/schemas.ts';
import { useDeadlineStore } from '../deadlines/deadlineStore.ts';
import type {
  BackgroundPattern,
  BoardRecord,
  CameraState,
  CanvasObject,
  CanvasTool,
  DailyGoalMinutes,
} from './types.ts';

interface HistoryEntry {
  objectsById: Record<string, CanvasObject>;
  orderedIds: string[];
}

export type NewCanvasObject = CanvasObject extends infer T
  ? T extends CanvasObject
    ? Omit<T, 'zIndex'>
    : never
  : never;

export type SaveStatus = 'saved' | 'saving' | 'offline' | 'error';

interface CanvasStoreState {
  boardId: string | null;
  ownerId: string;
  workspaceId: string;
  title: string;
  coverColor: string;
  coverEmoji: string;
  themeId: ThemeId;
  colorMode: ColorMode;
  backgroundPattern: BackgroundPattern;
  backgroundColor: string;
  dailyGoalMinutes: DailyGoalMinutes;
  pendingGoalMinutes?: DailyGoalMinutes;
  artId: string;
  paletteId: string;
  artSeed: number;
  unlockedRegionIds: number[];
  unlockOrder: number[];
  completedAtMs: number | null;
  motivationText: string;

  camera: CameraState;
  activeTool: CanvasTool;
  objectsById: Record<string, CanvasObject>;
  orderedIds: string[];
  selectedIds: string[];
  editingObjectId: string | null;
  clipboard: CanvasObject[];
  past: HistoryEntry[];
  future: HistoryEntry[];
  revision: number;
  saveStatus: SaveStatus;

  loadBoard: (board: BoardRecord) => void;
  setActiveTool: (tool: CanvasTool) => void;
  setEditingObjectId: (id: string | null) => void;
  setSelectedIds: (ids: string[]) => void;
  toggleSelection: (id: string) => void;
  setCamera: (camera: CameraState) => void;
  panBy: (dx: number, dy: number) => void;
  zoomTo: (nextZoom: number, focalClient?: { x: number; y: number }) => void;
  fitToScreen: (viewportWidth: number, viewportHeight: number) => void;
  focusObject: (id: string, viewportWidth: number, viewportHeight: number) => void;

  setBoardTitle: (title: string) => void;
  setBoardTheme: (themeId: ThemeId, colorMode?: ColorMode) => void;
  setBoardBackground: (pattern: BackgroundPattern, backgroundColor?: string) => void;
  setBoardArtProgress: (patch: {
    artId?: string;
    paletteId?: string;
    unlockedRegionIds?: number[];
    completedAtMs?: number | null;
    motivationText?: string;
    pendingGoalMinutes?: DailyGoalMinutes;
    dailyGoalMinutes?: DailyGoalMinutes;
  }) => void;
  setSaveStatus: (status: SaveStatus) => void;

  pushHistoryCheckpoint: () => void;
  addObject: (obj: NewCanvasObject, selectAfter?: boolean) => string;
  updateObject: (id: string, patch: Partial<CanvasObject>, recordHistory?: boolean) => void;
  updateObjectsBatch: (patches: Array<{ id: string; patch: Partial<CanvasObject> }>) => void;
  updateSelectedObjects: (patch: Partial<CanvasObject>, recordHistory?: boolean) => void;
  deleteSelected: () => string[];
  duplicateSelected: (offset?: { x: number; y: number }) => string[];
  copySelected: () => void;
  pasteClipboard: () => string[];
  toggleLockSelected: () => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  bringToFront: (ids: string[]) => void;
  bringForward: (ids: string[]) => void;
  sendBackward: (ids: string[]) => void;
  sendToBack: (ids: string[]) => void;
  undo: () => void;
  redo: () => void;
  toBoardRecord: () => BoardRecord | null;
}

const MAX_HISTORY = 60;

function cloneEntry(
  objectsById: Record<string, CanvasObject>,
  orderedIds: string[],
): HistoryEntry {
  const cloned: Record<string, CanvasObject> = {};
  for (const id of orderedIds) {
    const item = objectsById[id];
    if (item) cloned[id] = structuredClone(item);
  }
  return { objectsById: cloned, orderedIds: [...orderedIds] };
}

function reindexOrder(
  orderedIds: string[],
  objectsById: Record<string, CanvasObject>,
): Record<string, CanvasObject> {
  const nextById = { ...objectsById };
  orderedIds.forEach((id, idx) => {
    if (nextById[id]) {
      nextById[id] = { ...nextById[id], zIndex: idx + 1 };
    }
  });
  return nextById;
}

export function generateObjectId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export const DEFAULT_STICKY_BY_THEME: Record<ThemeId, StickyColor> = {
  matcha: 'mint',
  strawberry: 'rose',
  blueberry: 'sky',
  midnight: 'lavender',
};

export const useCanvasStore = create<CanvasStoreState>((set, get) => ({
  boardId: null,
  ownerId: 'guest',
  workspaceId: 'guest_ws',
  title: 'Untitled Board',
  coverColor: '#C7F5DC',
  coverEmoji: '',
  themeId: 'matcha',
  colorMode: 'light',
  backgroundPattern: 'dots',
  backgroundColor: '',
  dailyGoalMinutes: 15,
  pendingGoalMinutes: undefined,
  artId: 'cat',
  paletteId: 'original',
  artSeed: 1,
  unlockedRegionIds: [],
  unlockOrder: [],
  completedAtMs: null,
  motivationText: '',

  camera: { x: 80, y: 60, zoom: 1 },
  activeTool: 'select',
  objectsById: {},
  orderedIds: [],
  selectedIds: [],
  editingObjectId: null,
  clipboard: [],
  past: [],
  future: [],
  revision: 0,
  saveStatus: 'saved',

  loadBoard: (board) => {
    const objectsById: Record<string, CanvasObject> = {};
    const sorted = [...board.canvasSnapshot.objects].sort((a, b) => a.zIndex - b.zIndex);
    const orderedIds: string[] = [];
    sorted.forEach((obj, index) => {
      objectsById[obj.id] = { ...obj, zIndex: index + 1 };
      orderedIds.push(obj.id);
    });

    set({
      boardId: board.id,
      ownerId: board.ownerId,
      workspaceId: board.workspaceId,
      title: board.title,
      coverColor: board.coverColor ?? '#C7F5DC',
      coverEmoji: board.coverEmoji ?? '',
      themeId: board.themeId,
      colorMode: board.colorMode,
      backgroundPattern: board.backgroundPattern,
      backgroundColor: board.backgroundColor,
      dailyGoalMinutes: board.dailyGoalMinutes ?? 15,
      pendingGoalMinutes: board.pendingGoalMinutes,
      artId: board.artId ?? 'cat',
      paletteId: board.paletteId ?? 'original',
      artSeed: board.artSeed ?? 1,
      unlockedRegionIds: board.unlockedRegionIds ?? [],
      unlockOrder: board.unlockOrder ?? [],
      completedAtMs: board.completedAtMs ?? null,
      motivationText: board.motivationText ?? '',
      camera: board.canvasSnapshot.camera,
      activeTool: 'select',
      objectsById,
      orderedIds,
      selectedIds: [],
      editingObjectId: null,
      past: [],
      future: [],
      revision: 0,
      saveStatus: board.pendingSync ? 'offline' : 'saved',
    });
  },

  setActiveTool: (activeTool) => set({ activeTool, editingObjectId: null }),
  setEditingObjectId: (editingObjectId) => set({ editingObjectId }),
  setSelectedIds: (selectedIds) => set({ selectedIds }),

  toggleSelection: (id) =>
    set((state) => ({
      selectedIds: state.selectedIds.includes(id)
        ? state.selectedIds.filter((item) => item !== id)
        : [...state.selectedIds, id],
    })),

  setCamera: (camera) =>
    set({
      camera: {
        x: camera.x,
        y: camera.y,
        zoom: Math.min(4, Math.max(0.1, camera.zoom)),
      },
    }),

  panBy: (dx, dy) =>
    set((state) => ({
      camera: {
        ...state.camera,
        x: state.camera.x + dx,
        y: state.camera.y + dy,
      },
    })),

  zoomTo: (nextZoom, focalClient) =>
    set((state) => {
      const clampedZoom = Math.min(4, Math.max(0.1, nextZoom));
      if (!focalClient) {
        return { camera: { ...state.camera, zoom: clampedZoom } };
      }
      const worldX = (focalClient.x - state.camera.x) / state.camera.zoom;
      const worldY = (focalClient.y - state.camera.y) / state.camera.zoom;
      return {
        camera: {
          x: focalClient.x - worldX * clampedZoom,
          y: focalClient.y - worldY * clampedZoom,
          zoom: clampedZoom,
        },
      };
    }),

  fitToScreen: (viewportWidth, viewportHeight) => {
    const { orderedIds, objectsById } = get();
    const items = orderedIds
      .map((id) => objectsById[id])
      .filter((item): item is CanvasObject => Boolean(item && item.type !== 'connector'));
    if (items.length === 0) {
      set({ camera: { x: 80, y: 60, zoom: 1 } });
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const item of items) {
      minX = Math.min(minX, item.x);
      minY = Math.min(minY, item.y);
      maxX = Math.max(maxX, item.x + item.width);
      maxY = Math.max(maxY, item.y + item.height);
    }

    const contentW = Math.max(200, maxX - minX);
    const contentH = Math.max(200, maxY - minY);
    const pad = 120;
    const zoom = Math.min(
      1.3,
      Math.max(0.25, Math.min((viewportWidth - pad * 2) / contentW, (viewportHeight - pad * 2) / contentH)),
    );
    const x = viewportWidth / 2 - ((minX + maxX) / 2) * zoom;
    const y = viewportHeight / 2 - ((minY + maxY) / 2) * zoom;
    set({ camera: { x, y, zoom } });
  },

  focusObject: (id, viewportWidth, viewportHeight) => {
    const target = get().objectsById[id];
    if (!target || target.type === 'connector') return;
    const currentZoom = get().camera.zoom;
    const targetZoom = Math.min(1.4, Math.max(0.85, currentZoom));
    const cx = target.x + target.width / 2;
    const cy = target.y + target.height / 2;
    set({
      camera: {
        x: Math.round(viewportWidth / 2 - cx * targetZoom),
        y: Math.round(viewportHeight / 2 - cy * targetZoom),
        zoom: targetZoom,
      },
      selectedIds: [id],
      editingObjectId: null,
    });
  },

  setBoardTitle: (title) =>
    set((state) => ({ title, revision: state.revision + 1 })),

  setBoardTheme: (themeId, explicitMode) =>
    set((state) => ({
      themeId,
      colorMode: explicitMode ?? (themeId === 'midnight' ? 'dark' : state.colorMode),
      revision: state.revision + 1,
    })),

  setBoardBackground: (backgroundPattern, backgroundColor) =>
    set((state) => ({
      backgroundPattern,
      backgroundColor: backgroundColor !== undefined ? backgroundColor : state.backgroundColor,
      revision: state.revision + 1,
    })),

  setBoardArtProgress: (patch) =>
    set((state) => ({
      artId: patch.artId ?? state.artId,
      paletteId: patch.paletteId ?? state.paletteId,
      unlockedRegionIds: patch.unlockedRegionIds ?? state.unlockedRegionIds,
      completedAtMs: patch.completedAtMs !== undefined ? patch.completedAtMs : state.completedAtMs,
      motivationText: patch.motivationText !== undefined ? patch.motivationText : state.motivationText,
      pendingGoalMinutes:
        patch.pendingGoalMinutes !== undefined ? patch.pendingGoalMinutes : state.pendingGoalMinutes,
      dailyGoalMinutes: patch.dailyGoalMinutes ?? state.dailyGoalMinutes,
      revision: state.revision + 1,
    })),

  setSaveStatus: (saveStatus) => set({ saveStatus }),

  pushHistoryCheckpoint: () =>
    set((state) => ({
      past: [...state.past.slice(-(MAX_HISTORY - 1)), cloneEntry(state.objectsById, state.orderedIds)],
      future: [],
    })),

  addObject: (partialObj, selectAfter = true) => {
    const state = get();
    const checkpoint = cloneEntry(state.objectsById, state.orderedIds);
    const maxZ = state.orderedIds.reduce(
      (acc, id) => Math.max(acc, state.objectsById[id]?.zIndex ?? 0),
      0,
    );
    const fullObj = { ...partialObj, zIndex: maxZ + 1 } as CanvasObject;

    set({
      objectsById: { ...state.objectsById, [fullObj.id]: fullObj },
      orderedIds: [...state.orderedIds, fullObj.id],
      selectedIds: selectAfter ? [fullObj.id] : state.selectedIds,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), checkpoint],
      future: [],
      revision: state.revision + 1,
    });
    return fullObj.id;
  },

  updateObject: (id, patch, recordHistory = false) =>
    set((state) => {
      const existing = state.objectsById[id];
      if (!existing) return state;
      const past = recordHistory
        ? [...state.past.slice(-(MAX_HISTORY - 1)), cloneEntry(state.objectsById, state.orderedIds)]
        : state.past;
      const future = recordHistory ? [] : state.future;
      return {
        objectsById: {
          ...state.objectsById,
          [id]: { ...existing, ...patch } as CanvasObject,
        },
        past,
        future,
        revision: state.revision + 1,
      };
    }),

  updateObjectsBatch: (patches) =>
    set((state) => {
      if (patches.length === 0) return state;
      const nextById = { ...state.objectsById };
      for (const { id, patch } of patches) {
        const existing = nextById[id];
        if (existing) {
          nextById[id] = { ...existing, ...patch } as CanvasObject;
        }
      }
      return {
        objectsById: nextById,
        revision: state.revision + 1,
      };
    }),

  updateSelectedObjects: (patch, recordHistory = true) =>
    set((state) => {
      if (state.selectedIds.length === 0) return state;
      const past = recordHistory
        ? [...state.past.slice(-(MAX_HISTORY - 1)), cloneEntry(state.objectsById, state.orderedIds)]
        : state.past;
      const future = recordHistory ? [] : state.future;
      const nextById = { ...state.objectsById };
      let changed = false;

      for (const id of state.selectedIds) {
        const existing = nextById[id];
        if (!existing) continue;
        // Allow unlocking even if locked; block other style edits if locked
        if (existing.locked && patch.locked === undefined) continue;
        nextById[id] = { ...existing, ...patch } as CanvasObject;
        changed = true;
      }

      if (!changed) return state;
      return {
        objectsById: nextById,
        past,
        future,
        revision: state.revision + 1,
      };
    }),

  deleteSelected: () => {
    const state = get();
    if (state.selectedIds.length === 0) return [];
    const deletableIds = state.selectedIds.filter((id) => !state.objectsById[id]?.locked);
    if (deletableIds.length === 0) return [];

    const checkpoint = cloneEntry(state.objectsById, state.orderedIds);
    const removeSet = new Set(deletableIds);
    const nextById: Record<string, CanvasObject> = {};
    const nextOrder: string[] = [];

    for (const id of state.orderedIds) {
      const obj = state.objectsById[id];
      if (!obj || removeSet.has(id)) continue;
      if (
        obj.type === 'connector' &&
        ((obj.fromId && removeSet.has(obj.fromId)) || (obj.toId && removeSet.has(obj.toId)))
      ) {
        continue;
      }
      nextById[id] = obj;
      nextOrder.push(id);
    }

    set({
      objectsById: nextById,
      orderedIds: nextOrder,
      selectedIds: state.selectedIds.filter((id) => !removeSet.has(id)),
      editingObjectId: null,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), checkpoint],
      future: [],
      revision: state.revision + 1,
    });
    void useDeadlineStore.getState().clearLinkedObjects(deletableIds);
    return deletableIds;
  },

  duplicateSelected: (offset = { x: 28, y: 28 }) => {
    const state = get();
    if (state.selectedIds.length === 0) return [];
    const candidates = state.selectedIds
      .map((id) => state.objectsById[id])
      .filter((o): o is CanvasObject => Boolean(o && o.type !== 'connector'));
    if (candidates.length === 0) return [];

    const checkpoint = cloneEntry(state.objectsById, state.orderedIds);
    const nextById = { ...state.objectsById };
    const nextOrder = [...state.orderedIds];
    let maxZ = nextOrder.reduce((acc, id) => Math.max(acc, nextById[id]?.zIndex ?? 0), 0);
    const createdIds: string[] = [];

    for (const src of candidates) {
      maxZ += 1;
      const newId = generateObjectId(src.type);
      nextById[newId] = {
        ...structuredClone(src),
        id: newId,
        x: src.x + offset.x,
        y: src.y + offset.y,
        locked: false,
        groupId: undefined,
        zIndex: maxZ,
      };
      nextOrder.push(newId);
      createdIds.push(newId);
    }

    set({
      objectsById: nextById,
      orderedIds: nextOrder,
      selectedIds: createdIds,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), checkpoint],
      future: [],
      revision: state.revision + 1,
    });
    return createdIds;
  },

  copySelected: () =>
    set((state) => {
      const copied = state.selectedIds
        .map((id) => state.objectsById[id])
        .filter((o): o is CanvasObject => Boolean(o && o.type !== 'connector'))
        .map((o) => structuredClone(o));
      return copied.length > 0 ? { clipboard: copied } : state;
    }),

  pasteClipboard: () => {
    const state = get();
    if (state.clipboard.length === 0) return [];
    const checkpoint = cloneEntry(state.objectsById, state.orderedIds);
    const nextById = { ...state.objectsById };
    const nextOrder = [...state.orderedIds];
    let maxZ = nextOrder.reduce((acc, id) => Math.max(acc, nextById[id]?.zIndex ?? 0), 0);
    const createdIds: string[] = [];

    for (const item of state.clipboard) {
      maxZ += 1;
      const newId = generateObjectId(item.type);
      nextById[newId] = {
        ...structuredClone(item),
        id: newId,
        x: item.x + 32,
        y: item.y + 32,
        locked: false,
        groupId: undefined,
        zIndex: maxZ,
      };
      nextOrder.push(newId);
      createdIds.push(newId);
    }

    set({
      objectsById: nextById,
      orderedIds: nextOrder,
      selectedIds: createdIds,
      clipboard: state.clipboard.map((c) => ({ ...c, x: c.x + 32, y: c.y + 32 })),
      past: [...state.past.slice(-(MAX_HISTORY - 1)), checkpoint],
      future: [],
      revision: state.revision + 1,
    });
    return createdIds;
  },

  toggleLockSelected: () =>
    set((state) => {
      if (state.selectedIds.length === 0) return state;
      const checkpoint = cloneEntry(state.objectsById, state.orderedIds);
      const anyUnlocked = state.selectedIds.some((id) => !state.objectsById[id]?.locked);
      const nextById = { ...state.objectsById };
      for (const id of state.selectedIds) {
        const obj = nextById[id];
        if (obj) {
          nextById[id] = { ...obj, locked: anyUnlocked };
        }
      }
      return {
        objectsById: nextById,
        editingObjectId: anyUnlocked ? null : state.editingObjectId,
        past: [...state.past.slice(-(MAX_HISTORY - 1)), checkpoint],
        future: [],
        revision: state.revision + 1,
      };
    }),

  groupSelected: () =>
    set((state) => {
      const groupable = state.selectedIds.filter(
        (id) => state.objectsById[id] && state.objectsById[id].type !== 'connector',
      );
      if (groupable.length < 2) return state;
      const checkpoint = cloneEntry(state.objectsById, state.orderedIds);
      const groupId = generateObjectId('grp');
      const nextById = { ...state.objectsById };
      for (const id of groupable) {
        const obj = nextById[id];
        if (obj) nextById[id] = { ...obj, groupId };
      }
      return {
        objectsById: nextById,
        past: [...state.past.slice(-(MAX_HISTORY - 1)), checkpoint],
        future: [],
        revision: state.revision + 1,
      };
    }),

  ungroupSelected: () =>
    set((state) => {
      const grouped = state.selectedIds.filter((id) => Boolean(state.objectsById[id]?.groupId));
      if (grouped.length === 0) return state;
      const checkpoint = cloneEntry(state.objectsById, state.orderedIds);
      const groupIds = new Set(grouped.map((id) => state.objectsById[id]!.groupId!));
      const nextById = { ...state.objectsById };
      for (const id of state.orderedIds) {
        const obj = nextById[id];
        if (obj?.groupId && groupIds.has(obj.groupId)) {
          nextById[id] = { ...obj, groupId: undefined };
        }
      }
      return {
        objectsById: nextById,
        past: [...state.past.slice(-(MAX_HISTORY - 1)), checkpoint],
        future: [],
        revision: state.revision + 1,
      };
    }),

  bringToFront: (ids) =>
    set((state) => {
      if (ids.length === 0) return state;
      const targetSet = new Set(ids);
      const rest = state.orderedIds.filter((id) => !targetSet.has(id));
      const moved = state.orderedIds.filter((id) => targetSet.has(id));
      const nextOrder = [...rest, ...moved];
      if (nextOrder.every((id, i) => id === state.orderedIds[i])) return state;

      const checkpoint = cloneEntry(state.objectsById, state.orderedIds);
      return {
        objectsById: reindexOrder(nextOrder, state.objectsById),
        orderedIds: nextOrder,
        past: [...state.past.slice(-(MAX_HISTORY - 1)), checkpoint],
        future: [],
        revision: state.revision + 1,
      };
    }),

  bringForward: (ids) =>
    set((state) => {
      if (ids.length === 0) return state;
      const targetSet = new Set(ids);
      const nextOrder = [...state.orderedIds];
      let movedAny = false;
      for (let i = nextOrder.length - 2; i >= 0; i -= 1) {
        if (targetSet.has(nextOrder[i]) && !targetSet.has(nextOrder[i + 1])) {
          const tmp = nextOrder[i];
          nextOrder[i] = nextOrder[i + 1];
          nextOrder[i + 1] = tmp;
          movedAny = true;
        }
      }
      if (!movedAny) return state;

      const checkpoint = cloneEntry(state.objectsById, state.orderedIds);
      return {
        objectsById: reindexOrder(nextOrder, state.objectsById),
        orderedIds: nextOrder,
        past: [...state.past.slice(-(MAX_HISTORY - 1)), checkpoint],
        future: [],
        revision: state.revision + 1,
      };
    }),

  sendBackward: (ids) =>
    set((state) => {
      if (ids.length === 0) return state;
      const targetSet = new Set(ids);
      const nextOrder = [...state.orderedIds];
      let movedAny = false;
      for (let i = 1; i < nextOrder.length; i += 1) {
        if (targetSet.has(nextOrder[i]) && !targetSet.has(nextOrder[i - 1])) {
          const tmp = nextOrder[i];
          nextOrder[i] = nextOrder[i - 1];
          nextOrder[i - 1] = tmp;
          movedAny = true;
        }
      }
      if (!movedAny) return state;

      const checkpoint = cloneEntry(state.objectsById, state.orderedIds);
      return {
        objectsById: reindexOrder(nextOrder, state.objectsById),
        orderedIds: nextOrder,
        past: [...state.past.slice(-(MAX_HISTORY - 1)), checkpoint],
        future: [],
        revision: state.revision + 1,
      };
    }),

  sendToBack: (ids) =>
    set((state) => {
      if (ids.length === 0) return state;
      const targetSet = new Set(ids);
      const moved = state.orderedIds.filter((id) => targetSet.has(id));
      const rest = state.orderedIds.filter((id) => !targetSet.has(id));
      const nextOrder = [...moved, ...rest];
      if (nextOrder.every((id, i) => id === state.orderedIds[i])) return state;

      const checkpoint = cloneEntry(state.objectsById, state.orderedIds);
      return {
        objectsById: reindexOrder(nextOrder, state.objectsById),
        orderedIds: nextOrder,
        past: [...state.past.slice(-(MAX_HISTORY - 1)), checkpoint],
        future: [],
        revision: state.revision + 1,
      };
    }),

  undo: () =>
    set((state) => {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      const currentSnapshot = cloneEntry(state.objectsById, state.orderedIds);
      return {
        objectsById: previous.objectsById,
        orderedIds: previous.orderedIds,
        selectedIds: [],
        editingObjectId: null,
        past: state.past.slice(0, -1),
        future: [currentSnapshot, ...state.future.slice(0, MAX_HISTORY - 1)],
        revision: state.revision + 1,
      };
    }),

  redo: () =>
    set((state) => {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      const currentSnapshot = cloneEntry(state.objectsById, state.orderedIds);
      return {
        objectsById: next.objectsById,
        orderedIds: next.orderedIds,
        selectedIds: [],
        editingObjectId: null,
        past: [...state.past.slice(-(MAX_HISTORY - 1)), currentSnapshot],
        future: state.future.slice(1),
        revision: state.revision + 1,
      };
    }),

  toBoardRecord: () => {
    const state = get();
    if (!state.boardId) return null;
    const objects = state.orderedIds
      .map((id) => state.objectsById[id])
      .filter((o): o is CanvasObject => Boolean(o));

    return {
      id: state.boardId,
      ownerId: state.ownerId,
      workspaceId: state.workspaceId,
      title: state.title.trim() || 'Untitled Board',
      coverColor: state.coverColor,
      coverEmoji: state.coverEmoji,
      themeId: state.themeId,
      colorMode: state.colorMode,
      backgroundPattern: state.backgroundPattern,
      backgroundColor: state.backgroundColor,
      dailyGoalMinutes: state.dailyGoalMinutes,
      pendingGoalMinutes: state.pendingGoalMinutes,
      artId: state.artId,
      paletteId: state.paletteId,
      artSeed: state.artSeed,
      unlockedRegionIds: state.unlockedRegionIds,
      unlockOrder: state.unlockOrder,
      completedAtMs: state.completedAtMs,
      motivationText: state.motivationText,
      canvasSnapshot: {
        camera: state.camera,
        objects,
      },
      objectCount: objects.length,
      updatedAtMs: Date.now(),
    };
  },
}));
