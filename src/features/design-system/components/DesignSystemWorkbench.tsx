import { Check, Moon, Palette, Pencil, RotateCcw, Sparkles, Sun } from 'lucide-react';
import { useState } from 'react';
import { getCopy } from '../../../lib/i18n.ts';
import {
  StickyNoteDraftSchema,
  WorkspaceNameSchema,
  STICKER_KINDS,
  type StickerKind,
  type StickyColor,
  type ThemeId,
} from '../../../lib/schemas.ts';
import { useAuth } from '../../auth/AuthContext.tsx';
import { Button } from './Button.tsx';
import { Modal } from './Modal.tsx';
import { ProgressRing } from './ProgressRing.tsx';
import { Sticker } from './Sticker.tsx';
import { StickyNote } from './StickyNote.tsx';
import { SurfaceCard } from './SurfaceCard.tsx';
import { useDesignSystemStore } from '../store.ts';
import { RADII_TOKENS, THEME_PALETTES, TYPOGRAPHY_TOKENS } from '../tokens.ts';

const ROADMAP_PHASES = [
  { num: '01', name: 'Foundation, Auth & Design System', status: 'Active in this build' },
  { num: '02', name: 'Visual Boards & Interactive Canvas', status: 'Next · awaiting your approval' },
  { num: '03', name: 'Per-Board Deadlines & Global Upcoming', status: 'Planned' },
  { num: '04', name: 'Meaningful-Work Streak & Monthly Pixel-Art Reveal', status: 'Planned' },
  { num: '05', name: '3D Book Objects & Page-Flip PDF Reader', status: 'Planned' },
  { num: '06', name: 'NotebookLM-Style AI Study Assistant', status: 'Planned' },
  { num: '07', name: 'Onboarding, Notifications, Accessibility & PWA', status: 'Planned' },
] as const;

export function DesignSystemWorkbench() {
  const copy = getCopy('en');
  const { user, workspace, persistPreferences, renameWorkspace, signIn, isSigningIn } = useAuth();

  const themeId = useDesignSystemStore((s) => s.themeId);
  const colorMode = useDesignSystemStore((s) => s.colorMode);
  const dailyGoalMinutes = useDesignSystemStore((s) => s.dailyGoalMinutes);
  const setTheme = useDesignSystemStore((s) => s.setTheme);
  const setColorMode = useDesignSystemStore((s) => s.setColorMode);
  const setDailyGoalMinutes = useDesignSystemStore((s) => s.setDailyGoalMinutes);
  const pushToast = useDesignSystemStore((s) => s.pushToast);

  // Interactive preview state for the 6 core components
  const [noteTitle, setNoteTitle] = useState('Organic Chem · Ch. 4');
  const [noteBody, setNoteBody] = useState(
    'Review stereochemistry chair conformations before Friday lab quiz. Highlight pages 42–48.',
  );
  const [noteColor, setNoteColor] = useState<StickyColor>('mint');
  const [notePinned, setNotePinned] = useState(true);
  const [noteTilted, setNoteTilted] = useState(true);

  const [selectedSticker, setSelectedSticker] = useState<StickerKind>('coffee');
  const [activeMinutes, setActiveMinutes] = useState<number>(10);
  const [cardElevation, setCardElevation] = useState<'flat' | 'raised'>('raised');
  const [buttonLoadingDemo, setButtonLoadingDemo] = useState(false);

  // Goal & workspace settings modal state
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [editingWorkspace, setEditingWorkspace] = useState(false);
  const [workspaceInput, setWorkspaceInput] = useState(workspace?.name ?? 'My Study Desk');
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [savingWorkspace, setSavingWorkspace] = useState(false);

  const handleSelectTheme = async (nextTheme: ThemeId) => {
    const nextMode = nextTheme === 'midnight' ? 'dark' : colorMode;
    setTheme(nextTheme, nextMode);
    await persistPreferences({ themeId: nextTheme, colorMode: nextMode });
    pushToast({
      tone: 'success',
      title: `${copy.themes[nextTheme].name} applied`,
      description: user ? 'Saved to your profile.' : 'Active in local preview.',
    });
  };

  const handleSelectMode = async (nextMode: 'light' | 'dark') => {
    setColorMode(nextMode);
    await persistPreferences({ colorMode: nextMode });
  };

  const handleSelectGoal = async (minutes: 15 | 30) => {
    setDailyGoalMinutes(minutes);
    await persistPreferences({ dailyGoalMinutes: minutes });
    pushToast({
      tone: 'success',
      title: `Daily goal set to ${minutes} minutes`,
      description: 'Active time counts only during real study interactions.',
    });
  };

  const handleOpenRename = () => {
    setWorkspaceInput(workspace?.name ?? 'My Study Desk');
    setWorkspaceError(null);
    setEditingWorkspace(true);
  };

  const handleSaveWorkspaceName = async () => {
    const check = WorkspaceNameSchema.safeParse(workspaceInput);
    if (!check.success) {
      setWorkspaceError(check.error.issues[0]?.message ?? 'Invalid workspace name');
      return;
    }
    setWorkspaceError(null);
    if (!user || !workspace) {
      setEditingWorkspace(false);
      pushToast({
        tone: 'gentle',
        title: 'Sign in to save workspace name',
        description: 'Workspace names sync directly to your account.',
      });
      return;
    }

    setSavingWorkspace(true);
    try {
      await renameWorkspace(check.data);
      setEditingWorkspace(false);
    } catch {
      setWorkspaceError('Could not save workspace name. Please try again.');
    } finally {
      setSavingWorkspace(false);
    }
  };

  const handleValidateStickyNote = () => {
    const result = StickyNoteDraftSchema.safeParse({
      title: noteTitle,
      body: noteBody,
      color: noteColor,
    });
    if (!result.success) {
      pushToast({
        tone: 'error',
        title: 'Sticky note needs attention',
        description: result.error.issues[0]?.message ?? 'Check note fields.',
      });
      return;
    }
    pushToast({
      tone: 'success',
      title: 'Sticky note draft valid',
      description: `"${result.data.title}" ready for Phase 2 board placement.`,
    });
  };

  const activePaletteMeta = THEME_PALETTES.find((p) => p.id === themeId) ?? THEME_PALETTES[0];
  const activeSwatch = activePaletteMeta.swatches[colorMode];

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-16">
      {/* Guest Sign-in Notice (unobtrusive, actionable) */}
      {!user && (
        <SurfaceCard padding="compact" elevation="flat" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-[var(--text-primary)]">{copy.auth.guestBannerTitle}</p>
            <p className="text-xs text-[var(--text-muted)]">{copy.auth.guestBannerBody}</p>
          </div>
          <Button variant="primary" size="sm" loading={isSigningIn} onClick={() => void signIn()}>
            {copy.auth.signIn}
          </Button>
        </SurfaceCard>
      )}

      {/* Hero Split: Playful Desk Overview + Live Interactive Desk Cluster */}
      <section id="desk" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between gap-6 py-2">
          <div className="space-y-4">
            <p className="text-xs font-medium text-[var(--text-muted)]">{copy.desk.eyebrow}</p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] leading-[1.1]">
              {copy.desk.headline}
            </h1>
            <p className="text-base text-[var(--text-muted)] leading-relaxed max-w-xl">
              {copy.desk.subhead}
            </p>
          </div>

          <div className="space-y-5">
            {/* Workspace Name & Controls */}
            <SurfaceCard padding="compact" elevation="flat">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-[var(--text-muted)]">{copy.desk.workspaceLabel}</p>
                  {editingWorkspace ? (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={workspaceInput}
                        maxLength={80}
                        aria-label="Workspace name"
                        onChange={(e) => setWorkspaceInput(e.target.value)}
                        className="min-h-10 px-3 rounded-[8px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                      />
                      <Button
                        variant="primary"
                        size="sm"
                        loading={savingWorkspace}
                        onClick={() => void handleSaveWorkspaceName()}
                      >
                        {copy.desk.saveWorkspace}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditingWorkspace(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <p className="font-display text-lg font-semibold text-[var(--text-primary)] truncate">
                      {workspace?.name ?? 'My Study Desk'}
                    </p>
                  )}
                  {workspaceError && (
                    <p className="mt-1 text-xs text-[var(--danger)]">{workspaceError}</p>
                  )}
                </div>

                {!editingWorkspace && (
                  <Button
                    variant="secondary"
                    size="sm"
                    iconLeft={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={handleOpenRename}
                  >
                    {copy.desk.renameWorkspace}
                  </Button>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
                <span>{copy.desk.freeTierNote}</span>
                <span className="font-mono-tabular">Goal: {dailyGoalMinutes} min/day</span>
              </div>
            </SurfaceCard>
          </div>
        </div>

        {/* Right Column: Live Playful Desk Cluster */}
        <div className="lg:col-span-6 flex flex-col justify-between gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-stretch">
            <div className="sm:col-span-7">
              <StickyNote
                title={noteTitle}
                body={noteBody}
                color={noteColor}
                tilted={noteTilted}
                pinned={notePinned}
                onTitleChange={setNoteTitle}
                onBodyChange={setNoteBody}
                onColorChange={setNoteColor}
                onTogglePin={() => setNotePinned((p) => !p)}
                className="h-full"
              />
            </div>

            <div className="sm:col-span-5 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-center gap-3 py-2">
                <Sticker
                  kind="coffee"
                  rotation={-5}
                  selected={selectedSticker === 'coffee'}
                  onSelect={(k) => setSelectedSticker(k)}
                />
                <Sticker
                  kind="plant"
                  rotation={4}
                  selected={selectedSticker === 'plant'}
                  onSelect={(k) => setSelectedSticker(k)}
                />
              </div>

              <SurfaceCard padding="compact" elevation="raised">
                <p className="text-xs font-medium text-[var(--text-muted)] mb-3">
                  {copy.desk.activePreviewTitle}
                </p>
                <ProgressRing
                  currentMinutes={activeMinutes}
                  goalMinutes={dailyGoalMinutes}
                  freezesAvailable={1}
                  size={96}
                  strokeWidth={8}
                />
                <div className="mt-3 flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setActiveMinutes((m) => Math.min(45, m + 5))}
                  >
                    {copy.desk.addActiveMinute}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    iconLeft={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => setActiveMinutes(0)}
                  >
                    {copy.desk.resetActiveMinutes}
                  </Button>
                </div>
              </SurfaceCard>
            </div>
          </div>
        </div>
      </section>

      {/* Theme & Appearance Switcher */}
      <section aria-label={copy.themes.title}>
        <SurfaceCard
          title={copy.themes.title}
          subtitle="Four curated themes calibrated for WCAG AA legibility across both Light and Dark workspaces."
          elevation="flat"
          action={
            <div
              className="inline-flex items-center gap-1 p-1 rounded-[10px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
              role="group"
              aria-label="Color mode"
            >
              <button
                type="button"
                onClick={() => void handleSelectMode('light')}
                aria-pressed={colorMode === 'light'}
                className={[
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
                  colorMode === 'light'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                ].join(' ')}
              >
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.themes.lightLabel}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSelectMode('dark')}
                aria-pressed={colorMode === 'dark'}
                className={[
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
                  colorMode === 'dark'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                ].join(' ')}
              >
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.themes.darkLabel}</span>
              </button>
            </div>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {THEME_PALETTES.map((palette) => {
              const meta = copy.themes[palette.id];
              const isSelected = themeId === palette.id;
              const preview = palette.swatches[colorMode];
              return (
                <button
                  key={palette.id}
                  type="button"
                  onClick={() => void handleSelectTheme(palette.id)}
                  aria-pressed={isSelected}
                  className={[
                    'text-left p-4 rounded-[12px] border transition-colors cursor-pointer flex flex-col justify-between gap-3',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--bg-subtle)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)]',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-5 w-5 rounded-full border border-black/15"
                        style={{ backgroundColor: preview.canvas }}
                      />
                      <span
                        className="h-5 w-5 rounded-full border border-black/15"
                        style={{ backgroundColor: preview.surface }}
                      />
                      <span
                        className="h-5 w-5 rounded-full border border-black/15"
                        style={{ backgroundColor: preview.accent }}
                      />
                    </div>
                    {isSelected && (
                      <Check className="h-4 w-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                      {meta.name}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">{meta.note}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </SurfaceCard>
      </section>

      {/* Six Core Components Workbench */}
      <section id="components" className="space-y-6">
        <div className="space-y-1.5">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            {copy.components.sectionTitle}
          </h2>
          <p className="text-sm text-[var(--text-muted)] max-w-2xl">
            {copy.components.sectionLead}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* 1. Buttons */}
          <SurfaceCard
            title={copy.components.buttonsTitle}
            subtitle="Spring micro-bounce under 180ms with visible keyboard focus rings."
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                variant="primary"
                loading={buttonLoadingDemo}
                onClick={() => {
                  setButtonLoadingDemo(true);
                  window.setTimeout(() => setButtonLoadingDemo(false), 900);
                }}
              >
                Primary action
              </Button>
              <Button variant="secondary" onClick={() => setSettingsModalOpen(true)}>
                Secondary
              </Button>
              <Button
                variant="sticker"
                iconLeft={<Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() =>
                  pushToast({
                    tone: 'success',
                    title: 'Sticker button clicked',
                    description: 'Ready for Phase 2 board toolbars.',
                  })
                }
              >
                Sticker pop
              </Button>
              <Button
                variant="ghost"
                onClick={() =>
                  pushToast({
                    tone: 'gentle',
                    title: 'Ghost action',
                    description: 'Low-emphasis toolbar button.',
                  })
                }
              >
                Ghost
              </Button>
            </div>
          </SurfaceCard>

          {/* 2. Surface Cards */}
          <SurfaceCard
            title={copy.components.cardsTitle}
            subtitle="Single-level elevation with hairline borders or soft ambient paper shadows."
            elevation={cardElevation}
            footer={
              <div className="flex items-center justify-between gap-2">
                <span>Current depth: {cardElevation}</span>
                <button
                  type="button"
                  onClick={() => setCardElevation((e) => (e === 'flat' ? 'raised' : 'flat'))}
                  className="font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                >
                  Toggle depth
                </button>
              </div>
            }
          >
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Cards separate desk sections cleanly without nested borders or visual clutter.
            </p>
          </SurfaceCard>

          {/* 3. Sticky Note */}
          <SurfaceCard
            title={copy.components.stickyTitle}
            subtitle="Edit title/body inline, switch pastel ink pairs, and validate with Zod."
            action={
              <Button variant="ghost" size="sm" onClick={() => setNoteTilted((t) => !t)}>
                {noteTilted ? 'Straighten' : 'Tilt'}
              </Button>
            }
            footer={
              <div className="flex items-center justify-between gap-2">
                <span>5 WCAG AA swatches</span>
                <button
                  type="button"
                  onClick={handleValidateStickyNote}
                  className="font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                >
                  Validate draft
                </button>
              </div>
            }
          >
            <StickyNote
              title={noteTitle}
              body={noteBody}
              color={noteColor}
              tilted={noteTilted}
              pinned={notePinned}
              onTitleChange={setNoteTitle}
              onBodyChange={setNoteBody}
              onColorChange={setNoteColor}
              onTogglePin={() => setNotePinned((p) => !p)}
            />
          </SurfaceCard>

          {/* 4. Die-Cut Stickers */}
          <SurfaceCard
            title={copy.components.stickersTitle}
            subtitle="Custom crisp vector stickers with die-cut borders and gentle hover lift."
            className="md:col-span-2"
          >
            <div className="flex flex-wrap items-center gap-4">
              {STICKER_KINDS.map((kind, idx) => (
                <Sticker
                  key={kind}
                  kind={kind}
                  rotation={idx % 2 === 0 ? -3 : 3}
                  selected={selectedSticker === kind}
                  onSelect={(picked) => {
                    setSelectedSticker(picked);
                    pushToast({
                      tone: 'success',
                      title: `Selected ${picked} sticker`,
                      description: 'Stickers will be draggable onto boards in Phase 2.',
                    });
                  }}
                />
              ))}
            </div>
          </SurfaceCard>

          {/* 5. Focus Progress Ring */}
          <SurfaceCard
            title={copy.components.ringTitle}
            subtitle="Tracks meaningful active focus time with gentle streak freeze support."
          >
            <div className="space-y-4">
              <ProgressRing
                currentMinutes={activeMinutes}
                goalMinutes={dailyGoalMinutes}
                freezesAvailable={1}
                size={112}
                strokeWidth={9}
              />
              <div className="flex items-center gap-2">
                <Button
                  variant={dailyGoalMinutes === 15 ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => void handleSelectGoal(15)}
                >
                  15 min goal
                </Button>
                <Button
                  variant={dailyGoalMinutes === 30 ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => void handleSelectGoal(30)}
                >
                  30 min goal
                </Button>
              </div>
            </div>
          </SurfaceCard>

          {/* 6. Modal & Toast System */}
          <SurfaceCard
            title={copy.components.modalToastTitle}
            subtitle="Keyboard-accessible dialog and stacked non-intrusive feedback toasts."
            className="md:col-span-2 lg:col-span-3"
          >
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                iconLeft={<Palette className="h-4 w-4" aria-hidden="true" />}
                onClick={() => setSettingsModalOpen(true)}
              >
                {copy.components.openModal}
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  pushToast({
                    tone: 'success',
                    title: 'Notes autosaved',
                    description: 'Everything on your desk is safely stored.',
                  })
                }
              >
                {copy.components.triggerSuccessToast}
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  pushToast({
                    tone: 'gentle',
                    title: 'Gentle freeze protected your streak',
                    description: 'Yesterday stayed soft grey — today’s pixels are ready to color.',
                  })
                }
              >
                {copy.components.triggerGentleToast}
              </Button>
              <Button
                variant="ghost"
                onClick={() =>
                  pushToast({
                    tone: 'error',
                    title: 'Title is too long',
                    description: 'Keep sticky note titles under 80 characters.',
                  })
                }
              >
                {copy.components.triggerErrorToast}
              </Button>
            </div>
          </SurfaceCard>
        </div>
      </section>

      {/* Design Tokens Specification */}
      <section id="tokens" className="space-y-6">
        <div className="space-y-1.5">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Design tokens
          </h2>
          <p className="text-sm text-[var(--text-muted)]">
            Live CSS custom properties for the active theme ({copy.themes[themeId].name} · {colorMode}).
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <SurfaceCard title="Active color tokens" elevation="flat">
            <dl className="divide-y divide-[var(--border-hairline)] text-sm">
              {[
                { token: '--bg-canvas', hex: activeSwatch.canvas },
                { token: '--bg-surface', hex: activeSwatch.surface },
                { token: '--accent', hex: activeSwatch.accent },
                { token: '--text-primary', hex: activeSwatch.ink },
              ].map((row) => (
                <div key={row.token} className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="font-mono-tabular text-xs text-[var(--text-muted)]">{row.token}</dt>
                  <dd className="inline-flex items-center gap-2 font-mono-tabular text-xs font-medium">
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-black/15"
                      style={{ backgroundColor: row.hex }}
                    />
                    <span>{row.hex}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </SurfaceCard>

          <SurfaceCard title="Typography scale" elevation="flat">
            <dl className="divide-y divide-[var(--border-hairline)] text-sm">
              {TYPOGRAPHY_TOKENS.map((item) => (
                <div key={item.role} className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="font-medium text-[var(--text-primary)]">{item.role}</dt>
                  <dd className="font-mono-tabular text-xs text-[var(--text-muted)] text-right">
                    {item.family} · {item.spec}
                  </dd>
                </div>
              ))}
            </dl>
          </SurfaceCard>

          <SurfaceCard title="Radii scale" elevation="flat">
            <dl className="divide-y divide-[var(--border-hairline)] text-sm">
              {RADII_TOKENS.map((item) => (
                <div key={item.name} className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="font-mono-tabular text-xs text-[var(--text-primary)]">{item.name}</dt>
                  <dd className="text-xs text-[var(--text-muted)] text-right">
                    <span className="font-mono-tabular font-medium text-[var(--text-primary)]">{item.value}</span> · {item.usage}
                  </dd>
                </div>
              ))}
            </dl>
          </SurfaceCard>
        </div>
      </section>

      {/* Phased Build Roadmap */}
      <section id="roadmap" className="space-y-6 pb-8">
        <div className="space-y-1.5">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            {copy.roadmap.title}
          </h2>
          <p className="text-sm text-[var(--text-muted)]">{copy.roadmap.subtitle}</p>
        </div>

        <SurfaceCard padding="compact" elevation="flat">
          <ol className="divide-y divide-[var(--border-hairline)]">
            {ROADMAP_PHASES.map((phase) => (
              <li
                key={phase.num}
                className="py-3 px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4"
              >
                <div className="flex items-baseline gap-3">
                  <span className="font-mono-tabular text-xs font-semibold text-[var(--accent)]">
                    {phase.num}
                  </span>
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {phase.name}
                  </span>
                </div>
                <span className="text-xs text-[var(--text-muted)]">{phase.status}</span>
              </li>
            ))}
          </ol>
        </SurfaceCard>
      </section>

      {/* Goal & Preferences Modal */}
      <Modal
        open={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        title="Daily focus & theme settings"
        description="Customize how Sar Lote looks and how much active study time unlocks your daily pixel-art region."
        footer={
          <Button variant="primary" onClick={() => setSettingsModalOpen(false)}>
            Done
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-sm font-semibold text-[var(--text-primary)]">Daily active time goal</p>
            <div className="grid grid-cols-2 gap-3">
              {([15, 30] as const).map((minutes) => {
                const active = dailyGoalMinutes === minutes;
                return (
                  <button
                    key={minutes}
                    type="button"
                    onClick={() => void handleSelectGoal(minutes)}
                    aria-pressed={active}
                    className={[
                      'p-3.5 rounded-[12px] border text-left cursor-pointer transition-colors',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]',
                    ].join(' ')}
                  >
                    <p className="font-mono-tabular text-base font-semibold">{minutes} minutes</p>
                    <p className="text-xs opacity-80 mt-0.5">
                      {minutes === 15 ? 'Recommended · gentle daily rhythm' : 'Deep study session goal'}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-semibold text-[var(--text-primary)]">Missed-day behavior</p>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Gentle mode is active: missed days stay soft grayscale in your monthly pixel-art illustration without harsh penalties, and earned streak freezes protect your streak automatically.
            </p>
          </div>
        </div>
      </Modal>
    </main>
  );
}
