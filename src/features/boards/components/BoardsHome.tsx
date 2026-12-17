import { motion, useReducedMotion } from 'framer-motion';
import {
  Award,
  CalendarCheck2,
  CheckCircle2,
  Copy,
  Info,
  LayoutGrid,
  LogIn,
  LogOut,
  Moon,
  Pencil,
  Plus,
  Sun,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { CREATOR_URL } from '../../../lib/config.ts';
import { useAuth } from '../../auth/AuthContext.tsx';
import { RemindersPopover } from '../../deadlines/components/RemindersPopover.tsx';
import { UpcomingDeadlinesView } from '../../deadlines/components/UpcomingDeadlinesView.tsx';
import { formatDeadlineCountdown } from '../../deadlines/deadlineEngine.ts';
import { selectBoardDeadlines, useDeadlineStore } from '../../deadlines/deadlineStore.ts';
import type { DeadlineRecord } from '../../deadlines/types.ts';
import {
  AboutModal,
  Button,
  Modal,
  THEME_PALETTES,
  useDesignSystemStore,
} from '../../design-system/index.ts';
import { STICKY_SWATCH_META } from '../../design-system/tokens.ts';
import { CollectionGalleryContent } from '../../streak/components/CollectionGalleryModal.tsx';
import { PixelArtCanvas } from '../../streak/components/PixelArtCanvas.tsx';
import { PrintablePoster } from '../../streak/components/PrintablePoster.tsx';
import { PIXEL_ART_REGION_COUNT } from '../../streak/pixelArtData.ts';
import { normalizeTimezone, type ActivityDayRecord } from '../../streak/streakEngine.ts';
import type { BoardRecord } from '../types.ts';
import {
  CreateBoardModal,
  type CreateBoardWizardResult,
} from './CreateBoardModal.tsx';

interface BoardsHomeProps {
  boards: BoardRecord[];
  todayActivityByBoardId: Record<string, ActivityDayRecord>;
  loading: boolean;
  onOpenBoard: (board: BoardRecord) => void;
  onOpenBoardDeadline: (board: BoardRecord, deadline: DeadlineRecord) => void;
  onCreateBoard: (result: CreateBoardWizardResult) => Promise<void>;
  onRenameBoard: (board: BoardRecord, nextTitle: string) => Promise<void>;
  onDuplicateBoard: (board: BoardRecord) => Promise<void>;
  onDeleteBoard: (board: BoardRecord) => Promise<void>;
}

function formatRelativeTime(ms: number): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function BoardMiniPreview({ board }: { board: BoardRecord }) {
  const palette = THEME_PALETTES.find((p) => p.id === board.themeId) ?? THEME_PALETTES[0];
  const swatch = palette.swatches[board.colorMode];
  const bg = board.backgroundColor || swatch.canvas;
  const items = board.canvasSnapshot.objects.filter((o) => o.type !== 'connector').slice(0, 14);

  let minX = 0;
  let minY = 0;
  let maxX = 800;
  let maxY = 500;
  if (items.length > 0) {
    minX = Infinity;
    minY = Infinity;
    maxX = -Infinity;
    maxY = -Infinity;
    for (const item of items) {
      minX = Math.min(minX, item.x);
      minY = Math.min(minY, item.y);
      maxX = Math.max(maxX, item.x + item.width);
      maxY = Math.max(maxY, item.y + item.height);
    }
    minX -= 40;
    minY -= 40;
    maxX += 40;
    maxY += 40;
  }
  const spanW = Math.max(200, maxX - minX);
  const spanH = Math.max(140, maxY - minY);
  const scale = Math.min(240 / spanW, 130 / spanH);

  return (
    <div
      style={{ backgroundColor: bg }}
      className="relative h-36 w-full rounded-[12px] border border-[var(--border-hairline)] overflow-hidden flex items-center justify-center"
    >
      <svg width="240" height="130" viewBox="0 0 240 130" className="w-full h-full">
        {items.map((item) => {
          const rx = (item.x - minX) * scale;
          const ry = (item.y - minY) * scale;
          const rw = Math.max(10, item.width * scale);
          const rh = Math.max(8, item.height * scale);
          let fill = swatch.surface;
          if (item.type === 'sticky' || item.type === 'checklist') {
            fill = STICKY_SWATCH_META[item.color].dotHex;
          } else if (item.type === 'shape') {
            fill = item.fillHex;
          } else if (item.type === 'sticker') {
            fill = '#FDE68A';
          }
          return (
            <rect
              key={item.id}
              x={rx}
              y={ry}
              width={rw}
              height={rh}
              rx={item.type === 'sticker' ? rw / 2 : 3}
              fill={item.type === 'frame' ? 'none' : fill}
              stroke={item.type === 'frame' ? swatch.ink : 'rgba(0,0,0,0.12)'}
              strokeDasharray={item.type === 'frame' ? '3 2' : undefined}
              strokeWidth={1}
              opacity={item.type === 'frame' ? 0.35 : 0.92}
            />
          );
        })}
        {items.length === 0 && (
          <text
            x="120"
            y="68"
            textAnchor="middle"
            fill={swatch.ink}
            opacity="0.4"
            fontSize="11"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            Empty canvas
          </text>
        )}
      </svg>

      {/* Partly colored pixel-art buddy corner frame */}
      <div
        title={`${board.unlockedRegionIds?.length ?? 0}/${PIXEL_ART_REGION_COUNT} days colored`}
        className="absolute bottom-2 right-2 rounded-[10px] bg-[var(--bg-surface)]/95 border border-[var(--border-hairline)] shadow-sm p-1.5 flex items-center justify-center"
      >
        <PixelArtCanvas
          artId={board.artId ?? 'cat'}
          paletteId={board.paletteId ?? 'original'}
          unlockedRegionIds={board.unlockedRegionIds ?? []}
          size={42}
        />
      </div>

      {/* Optional cover emoji badge */}
      {board.coverEmoji && (
        <span
          style={{ backgroundColor: board.coverColor || 'var(--bg-surface)' }}
          className="absolute top-2 left-2 h-7 w-7 rounded-[8px] border border-black/10 shadow-xs flex items-center justify-center text-sm"
        >
          {board.coverEmoji}
        </span>
      )}
    </div>
  );
}

export function BoardsHome({
  boards,
  todayActivityByBoardId,
  loading,
  onOpenBoard,
  onOpenBoardDeadline,
  onCreateBoard,
  onRenameBoard,
  onDuplicateBoard,
  onDeleteBoard,
}: BoardsHomeProps) {
  const prefersReducedMotion = useReducedMotion();
  const { authReady, user, profile, workspace, isSigningIn, signIn, signOut, persistPreferences } =
    useAuth();
  const colorMode = useDesignSystemStore((s) => s.colorMode);
  const setColorMode = useDesignSystemStore((s) => s.setColorMode);
  const storeTimezone = useDesignSystemStore((s) => s.timezone);
  const timezone = useMemo(() => normalizeTimezone(storeTimezone), [storeTimezone]);

  const deadlinesById = useDeadlineStore((s) => s.deadlinesById);

  const [activeTab, setActiveTab] = useState<'boards' | 'upcoming' | 'collection'>('boards');
  const [newBoardOpen, setNewBoardOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [printTarget, setPrintTarget] = useState<BoardRecord | null>(null);

  const [renameTarget, setRenameTarget] = useState<BoardRecord | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const allDeadlines = useMemo(() => Object.values(deadlinesById), [deadlinesById]);
  const upcomingCount = allDeadlines.filter((d) => d.status !== 'done').length;

  const completedCount = boards.filter(
    (b) => (b.unlockedRegionIds?.length ?? 0) >= PIXEL_ART_REGION_COUNT || Boolean(b.completedAtMs),
  ).length;

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget) return;
    const clean = renameDraft.trim();
    if (!clean) return;
    await onRenameBoard(renameTarget, clean);
    setRenameTarget(null);
  };

  const handleToggleMode = async () => {
    const next = colorMode === 'light' ? 'dark' : 'light';
    setColorMode(next);
    await persistPreferences({ colorMode: next });
  };

  const handlePrintFromCollection = (board: BoardRecord) => {
    setPrintTarget(board);
    window.setTimeout(() => {
      window.print();
    }, 80);
  };

  return (
    <>
      <div className="no-print min-h-screen desk-dot-grid text-[var(--text-primary)] flex flex-col">
        {/* Compact 3-zone Workspace Header */}
        <header className="sticky top-0 z-30 bg-[var(--bg-surface)]/92 backdrop-blur-md border-b border-[var(--border-hairline)]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
            <span className="font-display text-xl font-bold tracking-tight whitespace-nowrap shrink-0">
              Sar Lote
            </span>

            <div className="hidden sm:flex items-center gap-6 text-sm text-[var(--text-muted)]">
              <span className="font-medium text-[var(--text-primary)] whitespace-nowrap shrink-0">
                {workspace?.name ?? 'My Study Desk'}
              </span>
              <span className="font-mono-tabular text-xs whitespace-nowrap shrink-0">
                {boards.length} {boards.length === 1 ? 'board' : 'boards'}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <RemindersPopover
                deadlines={allDeadlines}
                onSelectDeadline={(d) => {
                  const board = boards.find((b) => b.id === d.boardId);
                  if (board) onOpenBoardDeadline(board, d);
                }}
              />

              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                aria-label="About Sar Lote"
                title="About & creator"
                className="h-10 px-2.5 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors"
              >
                <Info className="h-4 w-4" aria-hidden="true" />
                <span className="hidden md:inline">About</span>
              </button>

              <button
                type="button"
                onClick={() => void handleToggleMode()}
                aria-label={colorMode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                className="h-10 w-10 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] inline-flex items-center justify-center cursor-pointer transition-colors"
              >
                {colorMode === 'light' ? (
                  <Moon className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Sun className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              {!authReady ? (
                <div className="h-10 w-28 rounded-[8px] bg-[var(--bg-subtle)]" aria-hidden="true" />
              ) : user ? (
                <Button
                  variant="secondary"
                  size="sm"
                  iconLeft={<LogOut className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => void signOut()}
                >
                  {profile?.displayName ? `${profile.displayName} · Sign out` : 'Sign out'}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  loading={isSigningIn}
                  iconLeft={<LogIn className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => void signIn()}
                >
                  Sign in with Google
                </Button>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Content */}
        <main className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                {activeTab === 'boards'
                  ? 'Your study boards'
                  : activeTab === 'upcoming'
                    ? 'Upcoming deadlines'
                    : 'Pixel art collection'}
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                {user
                  ? 'Synced across your account with offline autosave.'
                  : 'Saved locally on this device · Sign in with Google to sync to the cloud.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Clean 3-tab Switcher */}
              <div
                role="tablist"
                aria-label="Workspace views"
                className="inline-flex items-center gap-1 rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-1"
              >
                {(
                  [
                    {
                      id: 'boards',
                      label: 'Boards',
                      count: boards.length,
                      icon: <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />,
                    },
                    {
                      id: 'upcoming',
                      label: 'Upcoming',
                      count: upcomingCount,
                      icon: <CalendarCheck2 className="h-3.5 w-3.5" aria-hidden="true" />,
                    },
                    {
                      id: 'collection',
                      label: 'Collection',
                      count: completedCount,
                      icon: <Award className="h-3.5 w-3.5" aria-hidden="true" />,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={[
                      'h-9 px-3 rounded-[9px] inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap',
                      activeTab === tab.id
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]',
                    ].join(' ')}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                    {tab.count > 0 && (
                      <span className="font-mono-tabular text-[11px] opacity-80">
                        ({tab.count})
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <Button
                variant="primary"
                iconLeft={<Plus className="h-4 w-4" aria-hidden="true" />}
                onClick={() => setNewBoardOpen(true)}
              >
                New board
              </Button>
            </div>
          </div>

          {activeTab === 'upcoming' ? (
            <UpcomingDeadlinesView
              boards={boards}
              onOpenBoardDeadline={onOpenBoardDeadline}
            />
          ) : activeTab === 'collection' ? (
            <CollectionGalleryContent
              boards={boards}
              onPrintBoard={handlePrintFromCollection}
            />
          ) : loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-64 rounded-[16px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 animate-pulse space-y-3"
                >
                  <div className="h-36 rounded-[10px] bg-[var(--bg-subtle)]" />
                  <div className="h-4 w-2/3 rounded bg-[var(--bg-subtle)]" />
                  <div className="h-3 w-1/3 rounded bg-[var(--bg-subtle)]" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {/* Create New Board Card */}
              <motion.button
                type="button"
                whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                onClick={() => setNewBoardOpen(true)}
                className="min-h-[268px] rounded-[16px] border-2 border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)]/65 hover:bg-[var(--bg-surface)] hover:border-[var(--accent)] flex flex-col items-center justify-center gap-3 p-6 cursor-pointer transition-colors"
              >
                <div className="h-12 w-12 rounded-full bg-[var(--accent-soft)] text-[var(--accent-soft-ink)] flex items-center justify-center">
                  <Plus className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="text-center">
                  <p className="font-display text-base font-bold">New board</p>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Pick a daily goal &amp; pixel-art companion
                  </p>
                </div>
              </motion.button>

              {boards.map((board) => {
                const daysDone = board.unlockedRegionIds?.length ?? 0;
                const todayActivity = todayActivityByBoardId[board.id];
                const goalMins = board.dailyGoalMinutes ?? 15;
                const doneMins = Math.floor((todayActivity?.activeSeconds ?? 0) / 60);
                const metToday = Boolean(todayActivity?.goalMet);
                const nextDeadline = selectBoardDeadlines(deadlinesById, board.id).find(
                  (d) => d.status !== 'done',
                );
                const nextCountdown = nextDeadline
                  ? formatDeadlineCountdown(nextDeadline, Date.now(), timezone)
                  : null;

                return (
                  <motion.article
                    key={board.id}
                    layout={!prefersReducedMotion}
                    whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="group rounded-[16px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-3.5 flex flex-col justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenBoard(board)}
                      className="text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)] rounded-[10px]"
                    >
                      <BoardMiniPreview board={board} />
                      <h2 className="mt-3 font-display text-base font-bold text-[var(--text-primary)] truncate">
                        {board.title}
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)] font-mono-tabular">
                        {board.objectCount} {board.objectCount === 1 ? 'item' : 'items'} · Edited{' '}
                        {formatRelativeTime(board.updatedAtMs)}
                      </p>

                      {/* Pixel-art & Today's Goal Progress Row */}
                      <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                          {daysDone}/{PIXEL_ART_REGION_COUNT} days
                        </span>
                        <span
                          className={[
                            'inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold',
                            metToday ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]',
                          ].join(' ')}
                        >
                          {metToday && <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
                          {metToday ? 'Today met' : `${doneMins}/${goalMins}m today`}
                        </span>
                      </div>

                      {nextDeadline && nextCountdown && (
                        <div className="mt-2 rounded-[9px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                          <span className="truncate font-medium text-[var(--text-primary)]">
                            {nextDeadline.title}
                          </span>
                          <span
                            className={[
                              'shrink-0 font-semibold',
                              nextCountdown.tone === 'overdue'
                                ? 'text-[var(--warning)]'
                                : nextCountdown.tone === 'soon'
                                  ? 'text-[var(--accent)]'
                                  : 'text-[var(--text-muted)]',
                            ].join(' ')}
                          >
                            {nextCountdown.shortBadge}
                          </span>
                        </div>
                      )}
                    </button>

                    <div className="pt-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenBoard(board)}
                        className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer px-1.5 py-1"
                      >
                        Open canvas
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Rename ${board.title}`}
                          title="Rename"
                          onClick={() => {
                            setRenameTarget(board);
                            setRenameDraft(board.title);
                          }}
                          className="h-8 w-8 rounded-[8px] inline-flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Duplicate ${board.title}`}
                          title="Duplicate"
                          onClick={() => void onDuplicateBoard(board)}
                          className="h-8 w-8 rounded-[8px] inline-flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${board.title}`}
                          title="Delete"
                          onClick={() => void onDeleteBoard(board)}
                          className="h-8 w-8 rounded-[8px] inline-flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </main>

        <footer className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
          <span>Sar Lote · Playful study workspace</span>
          <a
            href={CREATOR_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[var(--text-primary)] underline-offset-4 hover:underline transition-colors"
          >
            Made with care by the creator ↗
          </a>
        </footer>

        {/* Multi-step Create Board Flow */}
        <CreateBoardModal
          open={newBoardOpen}
          onClose={() => setNewBoardOpen(false)}
          onSubmit={onCreateBoard}
        />

        <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />

        {/* Rename Board Modal */}
        <Modal
          open={Boolean(renameTarget)}
          onClose={() => setRenameTarget(null)}
          title="Rename board"
        >
          <form onSubmit={handleRenameSubmit} className="space-y-4">
            <input
              type="text"
              autoFocus
              value={renameDraft}
              maxLength={80}
              onChange={(e) => setRenameDraft(e.target.value)}
              className="w-full h-11 px-3.5 rounded-[10px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
            />
            <div className="flex items-center justify-end gap-2">
              <Button variant="ghost" onClick={() => setRenameTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Save name
              </Button>
            </div>
          </form>
        </Modal>
      </div>

      {printTarget && (
        <PrintablePoster
          title={printTarget.title}
          artId={printTarget.artId}
          paletteId={printTarget.paletteId}
          unlockedRegionIds={Array.from({ length: PIXEL_ART_REGION_COUNT }, (_, i) => i)}
          completedAtMs={printTarget.completedAtMs}
          motivationText={printTarget.motivationText}
        />
      )}
    </>
  );
}
