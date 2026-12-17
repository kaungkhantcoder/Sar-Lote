import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './features/auth/AuthContext.tsx';
import { ErrorBoundary } from './features/auth/ErrorBoundary.tsx';
import {
  BoardCanvasView,
  BoardsHome,
  createUserBoard,
  deleteUserBoard,
  duplicateUserBoard,
  listUserBoards,
  loadBoardById,
  saveBoardSnapshot,
  useCanvasStore,
  type BoardRecord,
} from './features/boards/index.ts';
import type { CreateBoardWizardResult } from './features/boards/components/CreateBoardModal.tsx';
import { useDeadlineStore } from './features/deadlines/deadlineStore.ts';
import { useDeadlineReminders } from './features/deadlines/reminderService.ts';
import type { DeadlineRecord } from './features/deadlines/types.ts';
import {
  applyDomTheme,
  ToastViewport,
  useDesignSystemStore,
} from './features/design-system/index.ts';
import { getLocalDateKey, normalizeTimezone, type ActivityDayRecord } from './features/streak/streakEngine.ts';
import { loadUserActivityDays } from './features/streak/streakService.ts';

function readBoardIdFromHash(): string | null {
  if (typeof window === 'undefined') return null;
  const match = window.location.hash.match(/^#board=([a-zA-Z0-9_\-]+)$/);
  return match ? match[1] : null;
}

function setBoardIdHash(boardId: string | null): void {
  if (typeof window === 'undefined') return;
  const target = boardId ? `#board=${boardId}` : '#boards';
  if (window.location.hash !== target) {
    window.history.replaceState(null, '', target);
  }
}

function SarLoteShell() {
  const prefersReducedMotion = useReducedMotion();
  const { authReady, user, workspace } = useAuth();
  const themeId = useDesignSystemStore((s) => s.themeId);
  const colorMode = useDesignSystemStore((s) => s.colorMode);
  const pushToast = useDesignSystemStore((s) => s.pushToast);

  const loadBoardIntoStore = useCanvasStore((s) => s.loadBoard);

  const [boards, setBoards] = useState<BoardRecord[]>([]);
  const [todayActivityByBoardId, setTodayActivityByBoardId] = useState<
    Record<string, ActivityDayRecord>
  >({});
  const [loadingBoards, setLoadingBoards] = useState(true);
  const [activeBoardId, setActiveBoardId] = useState<string | null>(() => readBoardIdFromHash());
  const [openingBoard, setOpeningBoard] = useState(false);
  const [canvasNavIntent, setCanvasNavIntent] = useState<{
    focusObjectId: string | null;
    openDeadlines: boolean;
  } | null>(null);

  const deadlinesById = useDeadlineStore((s) => s.deadlinesById);
  const hydrateDeadlines = useDeadlineStore((s) => s.hydrateDeadlines);
  const deleteDeadlinesForBoard = useDeadlineStore((s) => s.deleteDeadlinesForBoard);

  const refreshBoards = useCallback(async () => {
    if (!authReady) return;
    setLoadingBoards(true);
    try {
      const store = useDesignSystemStore.getState();
      const [list, allDays] = await Promise.all([
        listUserBoards(
          user?.uid ?? null,
          workspace?.id ?? null,
          store.themeId,
          store.colorMode,
        ),
        loadUserActivityDays(user?.uid ?? null),
        hydrateDeadlines(user?.uid ?? null),
      ]);
      setBoards(list);

      const tz = normalizeTimezone(
        typeof Intl !== 'undefined'
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : 'UTC',
      );
      const todayKey = getLocalDateKey(Date.now(), tz);
      const activityMap: Record<string, ActivityDayRecord> = {};
      for (const row of allDays) {
        if (row.localDate === todayKey) {
          activityMap[row.boardId] = row;
        }
      }
      setTodayActivityByBoardId(activityMap);

      // Restore board on page refresh if URL hash specifies a board
      const hashId = readBoardIdFromHash();
      if (hashId) {
        setOpeningBoard(true);
        const found =
          list.find((b) => b.id === hashId) ??
          (await loadBoardById(hashId, user?.uid ?? null));
        if (found) {
          loadBoardIntoStore(found);
          setActiveBoardId(found.id);
        } else {
          setActiveBoardId(null);
          setBoardIdHash(null);
        }
        setOpeningBoard(false);
      }
    } catch (error) {
      console.error('Failed to load boards:', error);
      pushToast({
        tone: 'error',
        title: 'Could not load boards',
        description: 'Showing cached workspace data if available.',
      });
    } finally {
      setLoadingBoards(false);
    }
  }, [authReady, hydrateDeadlines, loadBoardIntoStore, pushToast, user?.uid, workspace?.id]);

  useEffect(() => {
    void refreshBoards();
  }, [refreshBoards]);

  const handleOpenBoard = useCallback(
    async (board: BoardRecord, intent?: { focusObjectId: string | null; openDeadlines: boolean }) => {
      setCanvasNavIntent(intent ?? null);
      setOpeningBoard(true);
      setActiveBoardId(board.id);
      setBoardIdHash(board.id);
      try {
        const fresh = (await loadBoardById(board.id, user?.uid ?? null)) ?? board;
        loadBoardIntoStore(fresh);
      } finally {
        setOpeningBoard(false);
      }
    },
    [loadBoardIntoStore, user?.uid],
  );

  const handleOpenBoardDeadline = useCallback(
    (board: BoardRecord, deadline: DeadlineRecord) => {
      void handleOpenBoard(board, {
        focusObjectId: deadline.linkedObjectId,
        openDeadlines: true,
      });
    },
    [handleOpenBoard],
  );

  const handleReminderOpen = useCallback(
    (deadline: DeadlineRecord) => {
      const board = boards.find((b) => b.id === deadline.boardId);
      if (board) {
        handleOpenBoardDeadline(board, deadline);
      }
    },
    [boards, handleOpenBoardDeadline],
  );

  useDeadlineReminders(Object.values(deadlinesById), handleReminderOpen);

  const handleBackToBoards = useCallback(async () => {
    setActiveBoardId(null);
    setBoardIdHash(null);
    applyDomTheme(themeId, colorMode);
    await refreshBoards();
  }, [colorMode, refreshBoards, themeId]);

  const handleCreateBoard = useCallback(
    async (wizard: CreateBoardWizardResult) => {
      const created = await createUserBoard({
        ownerId: user?.uid ?? null,
        workspaceId: workspace?.id ?? null,
        title: wizard.title,
        coverColor: wizard.coverColor,
        coverEmoji: wizard.coverEmoji,
        themeId,
        colorMode,
        dailyGoalMinutes: wizard.dailyGoalMinutes,
        artId: wizard.artId,
        paletteId: wizard.paletteId,
      });
      setBoards((prev) => [created, ...prev]);
      loadBoardIntoStore(created);
      setActiveBoardId(created.id);
      setBoardIdHash(created.id);
    },
    [colorMode, loadBoardIntoStore, themeId, user?.uid, workspace?.id],
  );

  const handleRenameBoard = useCallback(async (board: BoardRecord, nextTitle: string) => {
    const updated: BoardRecord = { ...board, title: nextTitle, updatedAtMs: Date.now() };
    await saveBoardSnapshot(updated);
    setBoards((prev) => prev.map((b) => (b.id === board.id ? updated : b)));
    pushToast({ tone: 'success', title: `Renamed to "${nextTitle}"` });
  }, [pushToast]);

  const handleDuplicateBoard = useCallback(
    async (board: BoardRecord) => {
      const copy = await duplicateUserBoard(board, user?.uid ?? null, workspace?.id ?? null);
      setBoards((prev) => [copy, ...prev]);
      pushToast({ tone: 'success', title: `Duplicated "${board.title}"` });
    },
    [pushToast, user?.uid, workspace?.id],
  );

  const handleDeleteBoard = useCallback(
    async (board: BoardRecord) => {
      await Promise.all([
        deleteUserBoard(board.id, user?.uid ?? null),
        deleteDeadlinesForBoard(board.id, user?.uid ?? null),
      ]);
      setBoards((prev) => prev.filter((b) => b.id !== board.id));
      pushToast({ tone: 'gentle', title: `Deleted "${board.title}"` });
    },
    [deleteDeadlinesForBoard, pushToast, user?.uid],
  );

  return (
    <AnimatePresence mode="wait">
      {activeBoardId ? (
        <motion.div
          key="canvas-view"
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="h-screen w-screen overflow-hidden"
        >
          {openingBoard ? (
            <div className="h-screen w-screen desk-dot-grid flex items-center justify-center p-6">
              <div className="w-72 rounded-[20px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-6 space-y-4 animate-pulse">
                <div className="h-4 w-2/3 rounded bg-[var(--bg-subtle)]" />
                <div className="h-24 rounded-[12px] bg-[var(--bg-subtle)]" />
                <div className="h-3 w-1/2 rounded bg-[var(--bg-subtle)]" />
              </div>
            </div>
          ) : (
            <BoardCanvasView
              onBackToBoards={() => void handleBackToBoards()}
              initialFocusObjectId={canvasNavIntent?.focusObjectId ?? null}
              initialDeadlinesOpen={Boolean(canvasNavIntent?.openDeadlines)}
              onClearNavigationIntent={() => setCanvasNavIntent(null)}
            />
          )}
        </motion.div>
      ) : (
        <motion.div
          key="boards-home"
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
        >
          <BoardsHome
            boards={boards}
            todayActivityByBoardId={todayActivityByBoardId}
            loading={loadingBoards || !authReady}
            onOpenBoard={(b) => void handleOpenBoard(b)}
            onOpenBoardDeadline={handleOpenBoardDeadline}
            onCreateBoard={handleCreateBoard}
            onRenameBoard={handleRenameBoard}
            onDuplicateBoard={handleDuplicateBoard}
            onDeleteBoard={handleDeleteBoard}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <SarLoteShell />
        <ToastViewport />
      </AuthProvider>
    </ErrorBoundary>
  );
}
