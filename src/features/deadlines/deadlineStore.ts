import { create } from 'zustand';
import { notifyMeaningfulWork, sortDeadlinesByDueAsc } from './deadlineEngine.ts';
import {
  createDeadlineDoc,
  deleteDeadlineDoc,
  deleteDeadlinesForBoardDocs,
  listUserDeadlines,
  updateDeadlineDoc,
} from './deadlineService.ts';
import type {
  DeadlineCreateInput,
  DeadlineRecord,
  DeadlineStatus,
  DeadlineUpdateInput,
} from './types.ts';

interface DeadlineStoreState {
  deadlinesById: Record<string, DeadlineRecord>;
  loading: boolean;
  loadedOwnerId: string | null;
  linkingDeadlineId: string | null;
  lastDeleted: DeadlineRecord | null;

  hydrateDeadlines: (ownerId: string | null) => Promise<DeadlineRecord[]>;
  setLinkingDeadlineId: (id: string | null) => void;
  addDeadline: (
    ownerId: string | null,
    input: DeadlineCreateInput,
    explicitId?: string,
  ) => Promise<DeadlineRecord>;
  updateDeadline: (
    id: string,
    patch: DeadlineUpdateInput,
  ) => Promise<DeadlineRecord | null>;
  toggleCompleteDeadline: (id: string) => Promise<DeadlineRecord | null>;
  deleteDeadline: (id: string) => Promise<DeadlineRecord | null>;
  undoDeleteDeadline: () => Promise<DeadlineRecord | null>;
  clearLinkedObjects: (objectIds: string[]) => Promise<void>;
  deleteDeadlinesForBoard: (
    boardId: string,
    ownerId: string | null,
  ) => Promise<void>;
}

export const useDeadlineStore = create<DeadlineStoreState>((set, get) => ({
  deadlinesById: {},
  loading: false,
  loadedOwnerId: null,
  linkingDeadlineId: null,
  lastDeleted: null,

  hydrateDeadlines: async (ownerId) => {
    const ownerKey = ownerId ?? 'guest';
    set({ loading: true });
    try {
      const list = await listUserDeadlines(ownerId);
      const map: Record<string, DeadlineRecord> = {};
      for (const item of list) {
        map[item.id] = item;
      }
      set({ deadlinesById: map, loading: false, loadedOwnerId: ownerKey });
      return list;
    } catch {
      set({ loading: false });
      return Object.values(get().deadlinesById);
    }
  },

  setLinkingDeadlineId: (linkingDeadlineId) => set({ linkingDeadlineId }),

  addDeadline: async (ownerId, input, explicitId) => {
    const created = await createDeadlineDoc(ownerId, input, explicitId);
    set((state) => ({
      deadlinesById: { ...state.deadlinesById, [created.id]: created },
    }));
    notifyMeaningfulWork();
    return created;
  },

  updateDeadline: async (id, patch) => {
    const existing = get().deadlinesById[id];
    if (!existing) return null;
    const updated = await updateDeadlineDoc(existing, patch);
    set((state) => ({
      deadlinesById: { ...state.deadlinesById, [id]: updated },
    }));
    notifyMeaningfulWork();
    return updated;
  },

  toggleCompleteDeadline: async (id) => {
    const existing = get().deadlinesById[id];
    if (!existing) return null;
    const nextStatus: DeadlineStatus = existing.status === 'done' ? 'todo' : 'done';
    const nextCompletedAt = nextStatus === 'done' ? Date.now() : null;
    const updated = await updateDeadlineDoc(existing, {
      status: nextStatus,
      completedAt: nextCompletedAt,
    });
    set((state) => ({
      deadlinesById: { ...state.deadlinesById, [id]: updated },
    }));
    // Completing/un-completing a deadline counts toward meaningful active work (10s cap)
    notifyMeaningfulWork();
    return updated;
  },

  deleteDeadline: async (id) => {
    const existing = get().deadlinesById[id];
    if (!existing) return null;
    set((state) => {
      const next = { ...state.deadlinesById };
      delete next[id];
      return {
        deadlinesById: next,
        lastDeleted: existing,
        linkingDeadlineId: state.linkingDeadlineId === id ? null : state.linkingDeadlineId,
      };
    });
    await deleteDeadlineDoc(
      id,
      existing.ownerId === 'guest' ? null : existing.ownerId,
    );
    notifyMeaningfulWork();
    return existing;
  },

  undoDeleteDeadline: async () => {
    const target = get().lastDeleted;
    if (!target) return null;
    set({ lastDeleted: null });
    return get().addDeadline(
      target.ownerId === 'guest' ? null : target.ownerId,
      {
        boardId: target.boardId,
        title: target.title,
        note: target.note,
        dueAt: target.dueAt,
        hasTime: target.hasTime,
        status: target.status,
        linkedObjectId: target.linkedObjectId,
        remindOption: target.remindOption,
      },
      target.id,
    );
  },

  clearLinkedObjects: async (objectIds) => {
    if (objectIds.length === 0) return;
    const idSet = new Set(objectIds);
    const affected = Object.values(get().deadlinesById).filter(
      (d) => d.linkedObjectId && idSet.has(d.linkedObjectId),
    );
    if (affected.length === 0) return;

    const now = Date.now();
    set((state) => {
      const next = { ...state.deadlinesById };
      for (const d of affected) {
        if (next[d.id]) {
          next[d.id] = { ...next[d.id], linkedObjectId: null, updatedAt: now };
        }
      }
      return { deadlinesById: next };
    });

    await Promise.all(
      affected.map((d) => updateDeadlineDoc(d, { linkedObjectId: null })),
    );
  },

  deleteDeadlinesForBoard: async (boardId, ownerId) => {
    const all = Object.values(get().deadlinesById);
    const remaining: Record<string, DeadlineRecord> = {};
    for (const item of all) {
      if (item.boardId !== boardId) {
        remaining[item.id] = item;
      }
    }
    set({ deadlinesById: remaining });
    await deleteDeadlinesForBoardDocs(boardId, ownerId, all);
  },
}));

export function selectBoardDeadlines(
  deadlinesById: Record<string, DeadlineRecord>,
  boardId: string | null,
): DeadlineRecord[] {
  if (!boardId) return [];
  return sortDeadlinesByDueAsc(
    Object.values(deadlinesById).filter((d) => d.boardId === boardId),
  );
}
