import {
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowUp,
  ArrowUpToLine,
  Calendar,
  CalendarClock,
  CheckSquare,
  Circle,
  Clipboard,
  Cloud,
  Copy,
  Frame,
  Hand,
  Heart,
  ImagePlus,
  Lock,
  Maximize2,
  Minus,
  MousePointer2,
  MoveUpRight,
  Palette,
  Plus,
  Redo2,
  Settings2,
  Shapes,
  Smile,
  Square,
  Star,
  StickyNote as StickyIcon,
  Trash2,
  Type,
  Undo2,
  Unlock,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { applyDomTheme, useDesignSystemStore } from '../../design-system/index.ts';
import { DeadlinesPanel } from '../../deadlines/components/DeadlinesPanel.tsx';
import { RemindersPopover } from '../../deadlines/components/RemindersPopover.tsx';
import { selectBoardDeadlines, useDeadlineStore } from '../../deadlines/deadlineStore.ts';
import type { DeadlineRecord } from '../../deadlines/types.ts';
import { CompletionRevealModal } from '../../streak/components/CompletionRevealModal.tsx';
import { PrintablePoster } from '../../streak/components/PrintablePoster.tsx';
import { StreakProgressWidget } from '../../streak/components/StreakProgressWidget.tsx';
import { flushPendingBoardSync, saveBoardSnapshot } from '../boardService.ts';
import {
  DEFAULT_STICKY_BY_THEME,
  generateObjectId,
  useCanvasStore,
} from '../canvasStore.ts';
import { compressImageToDataUrl } from '../imageUtils.ts';
import type { BackgroundPattern, CanvasObject, CanvasTool, ShapeKind } from '../types.ts';
import { BackgroundPickerPanel } from './BackgroundPickerPanel.tsx';
import { BoardSettingsModal } from './BoardSettingsModal.tsx';
import { CanvasItemWrapper, type SnapGuideLine } from './CanvasItemWrapper.tsx';
import { ContextInspectorPanel } from './ContextInspectorPanel.tsx';
import { Minimap } from './Minimap.tsx';
import { StickerTrayPanel } from './StickerTrayPanel.tsx';

interface BoardCanvasViewProps {
  onBackToBoards: () => void;
  initialFocusObjectId?: string | null;
  initialDeadlinesOpen?: boolean;
  onClearNavigationIntent?: () => void;
}

function getBackgroundStyle(
  pattern: BackgroundPattern,
  customColor: string,
  camera: { x: number; y: number; zoom: number },
): CSSProperties {
  const baseColor = customColor || 'var(--bg-canvas)';
  const step = Math.max(10, 24 * camera.zoom);
  const posX = `${camera.x}px`;
  const posY = `${camera.y}px`;

  if (pattern === 'dots') {
    const dotSize = Math.max(1, 1.35 * camera.zoom);
    return {
      backgroundColor: baseColor,
      backgroundImage: `radial-gradient(circle, var(--dot-color) ${dotSize}px, transparent ${dotSize}px)`,
      backgroundSize: `${step}px ${step}px`,
      backgroundPosition: `${posX} ${posY}`,
    };
  }
  if (pattern === 'grid') {
    return {
      backgroundColor: baseColor,
      backgroundImage:
        'linear-gradient(to right, var(--dot-color) 1px, transparent 1px), linear-gradient(to bottom, var(--dot-color) 1px, transparent 1px)',
      backgroundSize: `${step}px ${step}px`,
      backgroundPosition: `${posX} ${posY}`,
    };
  }
  if (pattern === 'lines') {
    return {
      backgroundColor: baseColor,
      backgroundImage: 'linear-gradient(to bottom, var(--dot-color) 1px, transparent 1px)',
      backgroundSize: `${step}px ${step}px`,
      backgroundPosition: `${posX} ${posY}`,
    };
  }
  if (pattern === 'checker') {
    const size = step * 1.4;
    return {
      backgroundColor: baseColor,
      backgroundImage:
        'linear-gradient(45deg, var(--dot-color) 25%, transparent 25%), linear-gradient(-45deg, var(--dot-color) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--dot-color) 75%), linear-gradient(-45deg, transparent 75%, var(--dot-color) 75%)',
      backgroundSize: `${size}px ${size}px`,
      backgroundPosition: `${camera.x}px ${camera.y}px, ${camera.x}px ${camera.y + size / 2}px, ${camera.x + size / 2}px ${camera.y - size / 2}px, ${camera.x - size / 2}px ${camera.y}px`,
    };
  }
  if (pattern === 'paper') {
    return {
      backgroundColor: baseColor,
      backgroundImage:
        'radial-gradient(circle at 20% 25%, var(--dot-color) 0.7px, transparent 0.8px), radial-gradient(circle at 75% 65%, var(--dot-color) 0.6px, transparent 0.7px)',
      backgroundSize: `${step * 1.8}px ${step * 1.8}px`,
      backgroundPosition: `${posX} ${posY}`,
    };
  }
  return { backgroundColor: baseColor };
}

function getEdgeAnchor(
  from: { x: number; y: number; width: number; height: number },
  toCenter: { x: number; y: number },
): { x: number; y: number } {
  const cx = from.x + from.width / 2;
  const cy = from.y + from.height / 2;
  const dx = toCenter.x - cx;
  const dy = toCenter.y - cy;
  if (Math.abs(dx) > Math.abs(dy)) {
    return dx >= 0
      ? { x: from.x + from.width, y: cy }
      : { x: from.x, y: cy };
  }
  return dy >= 0
    ? { x: cx, y: from.y + from.height }
    : { x: cx, y: from.y };
}

export function BoardCanvasView({
  onBackToBoards,
  initialFocusObjectId,
  initialDeadlinesOpen,
  onClearNavigationIntent,
}: BoardCanvasViewProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const boardId = useCanvasStore((s) => s.boardId);
  const ownerId = useCanvasStore((s) => s.ownerId);
  const title = useCanvasStore((s) => s.title);
  const themeId = useCanvasStore((s) => s.themeId);
  const colorMode = useCanvasStore((s) => s.colorMode);
  const backgroundPattern = useCanvasStore((s) => s.backgroundPattern);
  const backgroundColor = useCanvasStore((s) => s.backgroundColor);
  const camera = useCanvasStore((s) => s.camera);
  const activeTool = useCanvasStore((s) => s.activeTool);
  const orderedIds = useCanvasStore((s) => s.orderedIds);
  const objectsById = useCanvasStore((s) => s.objectsById);
  const selectedIds = useCanvasStore((s) => s.selectedIds);
  const clipboardCount = useCanvasStore((s) => s.clipboard.length);
  const editingObjectId = useCanvasStore((s) => s.editingObjectId);
  const pastCount = useCanvasStore((s) => s.past.length);
  const futureCount = useCanvasStore((s) => s.future.length);
  const revision = useCanvasStore((s) => s.revision);
  const saveStatus = useCanvasStore((s) => s.saveStatus);

  const setActiveTool = useCanvasStore((s) => s.setActiveTool);
  const setSelectedIds = useCanvasStore((s) => s.setSelectedIds);
  const setEditingObjectId = useCanvasStore((s) => s.setEditingObjectId);
  const setBoardTitle = useCanvasStore((s) => s.setBoardTitle);
  const setSaveStatus = useCanvasStore((s) => s.setSaveStatus);
  const panBy = useCanvasStore((s) => s.panBy);
  const zoomTo = useCanvasStore((s) => s.zoomTo);
  const fitToScreen = useCanvasStore((s) => s.fitToScreen);
  const focusObject = useCanvasStore((s) => s.focusObject);
  const addObject = useCanvasStore((s) => s.addObject);
  const deleteSelected = useCanvasStore((s) => s.deleteSelected);
  const duplicateSelected = useCanvasStore((s) => s.duplicateSelected);
  const copySelected = useCanvasStore((s) => s.copySelected);
  const pasteClipboard = useCanvasStore((s) => s.pasteClipboard);
  const toggleLockSelected = useCanvasStore((s) => s.toggleLockSelected);
  const groupSelected = useCanvasStore((s) => s.groupSelected);
  const ungroupSelected = useCanvasStore((s) => s.ungroupSelected);
  const dailyGoalMinutes = useCanvasStore((s) => s.dailyGoalMinutes);
  const pendingGoalMinutes = useCanvasStore((s) => s.pendingGoalMinutes);
  const artId = useCanvasStore((s) => s.artId);
  const paletteId = useCanvasStore((s) => s.paletteId);
  const unlockedRegionIds = useCanvasStore((s) => s.unlockedRegionIds);
  const completedAtMs = useCanvasStore((s) => s.completedAtMs);
  const motivationText = useCanvasStore((s) => s.motivationText);

  const bringToFront = useCanvasStore((s) => s.bringToFront);
  const bringForward = useCanvasStore((s) => s.bringForward);
  const sendBackward = useCanvasStore((s) => s.sendBackward);
  const sendToBack = useCanvasStore((s) => s.sendToBack);
  const setBoardArtProgress = useCanvasStore((s) => s.setBoardArtProgress);
  const undo = useCanvasStore((s) => s.undo);
  const redo = useCanvasStore((s) => s.redo);
  const toBoardRecord = useCanvasStore((s) => s.toBoardRecord);

  const pushToast = useDesignSystemStore((s) => s.pushToast);

  const [viewportSize, setViewportSize] = useState({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  });
  const [spacePressed, setSpacePressed] = useState(false);
  const [stickerTrayOpen, setStickerTrayOpen] = useState(false);
  const [bgPickerOpen, setBgPickerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deadlinesOpen, setDeadlinesOpen] = useState(Boolean(initialDeadlinesOpen));
  const [completionOpen, setCompletionOpen] = useState(false);
  const [todayActiveSeconds, setTodayActiveSeconds] = useState(0);
  const [shapeMenuOpen, setShapeMenuOpen] = useState(false);
  const [activeShapeKind, setActiveShapeKind] = useState<ShapeKind>('rounded_rect');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(title);
  const [marqueeRect, setMarqueeRect] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const [snapGuides, setSnapGuides] = useState<SnapGuideLine[]>([]);
  const [connectorDraft, setConnectorDraft] = useState<{
    fromId: string | null;
    fromPt: { x: number; y: number };
    toPt: { x: number; y: number };
  } | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    objectId: string;
    x: number;
    y: number;
  } | null>(null);

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchDistanceRef = useRef<number | null>(null);

  const deadlinesById = useDeadlineStore((s) => s.deadlinesById);
  const setLinkingDeadlineId = useDeadlineStore((s) => s.setLinkingDeadlineId);
  const boardDeadlines = useMemo(
    () => selectBoardDeadlines(deadlinesById, boardId),
    [boardId, deadlinesById],
  );
  const pendingDeadlineCount = boardDeadlines.filter((d) => d.status !== 'done').length;

  useEffect(() => {
    if (!initialFocusObjectId && !initialDeadlinesOpen) return;
    if (initialFocusObjectId) {
      focusObject(initialFocusObjectId, viewportSize.w, viewportSize.h);
      setDeadlinesOpen(true);
    } else if (initialDeadlinesOpen) {
      setDeadlinesOpen(true);
    }
    onClearNavigationIntent?.();
  }, [
    focusObject,
    initialDeadlinesOpen,
    initialFocusObjectId,
    onClearNavigationIntent,
    viewportSize.h,
    viewportSize.w,
  ]);

  // Apply per-board theme & color mode to document root while inside Canvas
  useEffect(() => {
    applyDomTheme(themeId, colorMode);
  }, [themeId, colorMode]);

  useEffect(() => {
    setTitleDraft(title);
  }, [title]);

  // Track viewport size
  useEffect(() => {
    const handleResize = () => {
      setViewportSize({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Debounced autosave (~1s) + offline queue sync
  useEffect(() => {
    if (!boardId || revision === 0) return;
    setSaveStatus('saving');
    const timer = window.setTimeout(async () => {
      const record = toBoardRecord();
      if (!record) return;
      try {
        const res = await saveBoardSnapshot(record);
        setSaveStatus(res.status === 'offline' ? 'offline' : 'saved');
      } catch {
        setSaveStatus('error');
      }
    }, 950);
    return () => window.clearTimeout(timer);
  }, [boardId, revision, setSaveStatus, toBoardRecord]);

  // Online event flushes pending IndexedDB board syncs
  useEffect(() => {
    const handleOnline = async () => {
      if (ownerId && ownerId !== 'guest') {
        const synced = await flushPendingBoardSync(ownerId);
        if (synced > 0) {
          setSaveStatus('saved');
          pushToast({
            tone: 'success',
            title: 'Back online',
            description: 'Offline board changes synced cleanly.',
          });
        }
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [ownerId, pushToast, setSaveStatus]);

  // Non-passive wheel handler for smooth zoom (Ctrl+scroll) and 2-finger pan
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const factor = e.deltaY < 0 ? 1.09 : 0.91;
        const currentZoom = useCanvasStore.getState().camera.zoom;
        zoomTo(currentZoom * factor, { x: e.clientX, y: e.clientY });
      } else {
        panBy(-e.deltaX, -e.deltaY);
      }
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [panBy, zoomTo]);

  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const cam = useCanvasStore.getState().camera;
      return {
        x: (clientX - cam.x) / cam.zoom,
        y: (clientY - cam.y) / cam.zoom,
      };
    },
    [],
  );

  const createObjectAt = useCallback(
    (tool: CanvasTool, worldPt: { x: number; y: number }, extra?: { stickerId?: string; shapeKind?: ShapeKind }) => {
      const defaultSticky = DEFAULT_STICKY_BY_THEME[themeId];
      if (tool === 'sticky') {
        const tilt = Math.round((Math.random() * 5 - 2.5) * 10) / 10;
        const id = addObject({
          id: generateObjectId('sticky'),
          type: 'sticky',
          x: Math.round(worldPt.x - 105),
          y: Math.round(worldPt.y - 100),
          width: 210,
          height: 200,
          rotation: tilt,
          text: '',
          color: defaultSticky,
          decoration: 'none',
          font: 'sans',
          fontSize: 'md',
        });
        setEditingObjectId(id);
        setActiveTool('select');
        return;
      }

      if (tool === 'text') {
        const id = addObject({
          id: generateObjectId('text'),
          type: 'text',
          x: Math.round(worldPt.x - 110),
          y: Math.round(worldPt.y - 30),
          width: 240,
          height: 84,
          rotation: 0,
          text: '',
          bold: false,
          italic: false,
          font: 'display',
          fontSize: 'lg',
          colorHex: '',
        });
        setEditingObjectId(id);
        setActiveTool('select');
        return;
      }

      if (tool === 'checklist') {
        addObject({
          id: generateObjectId('list'),
          type: 'checklist',
          x: Math.round(worldPt.x - 120),
          y: Math.round(worldPt.y - 105),
          width: 240,
          height: 215,
          rotation: 0,
          title: 'Study checklist',
          color: defaultSticky === 'mint' ? 'butter' : defaultSticky,
          font: 'sans',
          items: [
            { id: generateObjectId('chk'), text: 'First task', done: false },
            { id: generateObjectId('chk'), text: 'Review notes', done: false },
          ],
        });
        setActiveTool('select');
        return;
      }

      if (tool === 'shape') {
        const kind = extra?.shapeKind ?? activeShapeKind;
        addObject({
          id: generateObjectId('shape'),
          type: 'shape',
          x: Math.round(worldPt.x - 75),
          y: Math.round(worldPt.y - 65),
          width: 150,
          height: 130,
          rotation: 0,
          shapeKind: kind,
          fillHex: '#C7F5DC',
          strokeHex: '#1F6F54',
          label: '',
          font: 'display',
        });
        setActiveTool('select');
        return;
      }

      if (tool === 'sticker') {
        addObject({
          id: generateObjectId('sticker'),
          type: 'sticker',
          x: Math.round(worldPt.x - 52),
          y: Math.round(worldPt.y - 52),
          width: 104,
          height: 104,
          rotation: Math.round(Math.random() * 14 - 7),
          stickerId: extra?.stickerId ?? 'matcha',
        });
        setActiveTool('select');
        return;
      }

      if (tool === 'frame') {
        addObject({
          id: generateObjectId('frame'),
          type: 'frame',
          x: Math.round(worldPt.x - 210),
          y: Math.round(worldPt.y - 150),
          width: 420,
          height: 300,
          rotation: 0,
          title: 'Study group',
          tintHex: 'rgba(128, 128, 128, 0.07)',
        });
        setActiveTool('select');
        return;
      }

      if (tool === 'deadline_card') {
        addObject({
          id: generateObjectId('dcard'),
          type: 'deadline_card',
          x: Math.round(worldPt.x - 132),
          y: Math.round(worldPt.y - 118),
          width: 264,
          height: 236,
          rotation: 0,
          title: 'Upcoming deadlines',
          color: defaultSticky,
          decoration: 'pin',
          font: 'sans',
          maxItems: 4,
        });
        setActiveTool('select');
      }
    },
    [activeShapeKind, addObject, setActiveTool, setEditingObjectId, themeId],
  );

  // Paste handler (supports OS images + copied canvas objects)
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      if (editingObjectId || editingTitle) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const files = e.clipboardData?.files;
      if (files && files.length > 0) {
        const imgFile = Array.from(files).find((f) => f.type.startsWith('image/'));
        if (imgFile) {
          e.preventDefault();
          try {
            const compressed = await compressImageToDataUrl(imgFile);
            const center = screenToWorld(viewportSize.w / 2, viewportSize.h / 2);
            addObject({
              id: generateObjectId('img'),
              type: 'image',
              x: Math.round(center.x - compressed.width / 2),
              y: Math.round(center.y - compressed.height / 2),
              width: compressed.width,
              height: compressed.height,
              rotation: 0,
              src: compressed.src,
              caption: '',
              frameStyle: 'polaroid',
            });
          } catch {
            pushToast({ tone: 'error', title: 'Could not paste image' });
          }
          return;
        }
      }
      pasteClipboard();
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [addObject, editingObjectId, editingTitle, pasteClipboard, pushToast, screenToWorld, viewportSize.h, viewportSize.w]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !editingObjectId && !editingTitle) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          setSpacePressed(true);
          return;
        }
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || editingObjectId || editingTitle) {
        if (e.key === 'Escape') {
          setEditingObjectId(null);
          setEditingTitle(false);
        }
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        copySelected();
        return;
      }
      if (mod && e.key.toLowerCase() === 'x') {
        e.preventDefault();
        copySelected();
        deleteSelected();
        return;
      }
      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateSelected();
        return;
      }
      if (mod && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        const s = useCanvasStore.getState();
        const selectable = s.orderedIds.filter((oid) => s.objectsById[oid]?.type !== 'connector');
        setSelectedIds(selectable);
        return;
      }
      if (mod && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        if (e.shiftKey) ungroupSelected();
        else groupSelected();
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteSelected();
        return;
      }
      if (e.key === 'Escape') {
        setSelectedIds([]);
        setStickerTrayOpen(false);
        setBgPickerOpen(false);
        setShapeMenuOpen(false);
        setContextMenu(null);
        return;
      }

      if (!mod && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'v') setActiveTool('select');
        else if (k === 'h') setActiveTool('hand');
        else if (k === 's') setActiveTool('sticky');
        else if (k === 't') setActiveTool('text');
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [
    copySelected,
    deleteSelected,
    duplicateSelected,
    editingObjectId,
    editingTitle,
    groupSelected,
    redo,
    setActiveTool,
    setEditingObjectId,
    setSelectedIds,
    undo,
    ungroupSelected,
  ]);

  const startConnectorDrag = useCallback(
    (fromId: string | null, startPt: { x: number; y: number }) => {
      setConnectorDraft({ fromId, fromPt: startPt, toPt: startPt });

      const onMove = (ev: PointerEvent) => {
        const pt = screenToWorld(ev.clientX, ev.clientY);
        setConnectorDraft((prev) => (prev ? { ...prev, toPt: pt } : null));
      };

      const onUp = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);

        const endPt = screenToWorld(ev.clientX, ev.clientY);
        const state = useCanvasStore.getState();
        // Find target object under pointer
        let targetId: string | null = null;
        for (let i = state.orderedIds.length - 1; i >= 0; i -= 1) {
          const candidate = state.objectsById[state.orderedIds[i]];
          if (!candidate || candidate.type === 'connector' || candidate.id === fromId) continue;
          if (
            endPt.x >= candidate.x &&
            endPt.x <= candidate.x + candidate.width &&
            endPt.y >= candidate.y &&
            endPt.y <= candidate.y + candidate.height
          ) {
            targetId = candidate.id;
            break;
          }
        }

        if (fromId || targetId || Math.hypot(endPt.x - startPt.x, endPt.y - startPt.y) > 24) {
          addObject({
            id: generateObjectId('conn'),
            type: 'connector',
            x: 0,
            y: 0,
            width: 1,
            height: 1,
            rotation: 0,
            fromId,
            toId: targetId,
            fromPoint: startPt,
            toPoint: endPt,
            strokeHex: '#1F6F54',
            curved: true,
          });
        }
        setConnectorDraft(null);
        setActiveTool('select');
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [addObject, screenToWorld, setActiveTool],
  );

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setContextMenu(null);
    setShapeMenuOpen(false);
    setEditingObjectId(null);

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Two-finger pinch zoom & pan on touch devices
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      pinchDistanceRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      return;
    }

    const isPanGesture =
      e.button === 1 || spacePressed || activeTool === 'hand';

    if (isPanGesture) {
      let lastX = e.clientX;
      let lastY = e.clientY;
      const onMove = (ev: PointerEvent) => {
        if (activePointersRef.current.size === 2) {
          activePointersRef.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
          const pts = Array.from(activePointersRef.current.values());
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          if (pinchDistanceRef.current) {
            const ratio = dist / pinchDistanceRef.current;
            const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
            zoomTo(useCanvasStore.getState().camera.zoom * ratio, mid);
          }
          pinchDistanceRef.current = dist;
          return;
        }
        panBy(ev.clientX - lastX, ev.clientY - lastY);
        lastX = ev.clientX;
        lastY = ev.clientY;
      };
      const onUp = (ev: PointerEvent) => {
        activePointersRef.current.delete(ev.pointerId);
        pinchDistanceRef.current = null;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return;
    }

    const worldPt = screenToWorld(e.clientX, e.clientY);

    if (activeTool === 'connector') {
      startConnectorDrag(null, worldPt);
      return;
    }

    if (activeTool === 'image') {
      fileInputRef.current?.click();
      setActiveTool('select');
      return;
    }

    if (activeTool !== 'select') {
      createObjectAt(activeTool, worldPt);
      return;
    }

    // Marquee selection box on empty canvas
    if (!e.shiftKey) setSelectedIds([]);
    const startWorld = worldPt;
    let lastTouchX = e.clientX;
    let lastTouchY = e.clientY;

    const onMove = (ev: PointerEvent) => {
      if (activePointersRef.current.size === 2) {
        activePointersRef.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (pinchDistanceRef.current) {
          const ratio = dist / pinchDistanceRef.current;
          const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
          zoomTo(useCanvasStore.getState().camera.zoom * ratio, mid);
        }
        pinchDistanceRef.current = dist;
        setMarqueeRect(null);
        return;
      }

      // Single-finger touch drag on empty canvas pans naturally
      if (ev.pointerType === 'touch') {
        panBy(ev.clientX - lastTouchX, ev.clientY - lastTouchY);
        lastTouchX = ev.clientX;
        lastTouchY = ev.clientY;
        return;
      }

      const cur = screenToWorld(ev.clientX, ev.clientY);
      const x = Math.min(startWorld.x, cur.x);
      const y = Math.min(startWorld.y, cur.y);
      const w = Math.abs(cur.x - startWorld.x);
      const h = Math.abs(cur.y - startWorld.y);
      setMarqueeRect({ x, y, w, h });
    };

    const onUp = (ev: PointerEvent) => {
      activePointersRef.current.delete(ev.pointerId);
      pinchDistanceRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);

      setMarqueeRect((rect) => {
        if (rect && rect.w > 6 && rect.h > 6) {
          const state = useCanvasStore.getState();
          const hitIds = state.orderedIds.filter((oid) => {
            const obj = state.objectsById[oid];
            if (!obj || obj.type === 'connector') return false;
            return (
              obj.x < rect.x + rect.w &&
              obj.x + obj.width > rect.x &&
              obj.y < rect.y + rect.h &&
              obj.y + obj.height > rect.y
            );
          });
          setSelectedIds(hitIds);
        }
        return null;
      });
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleDropOnCanvas = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const stickerId = e.dataTransfer.getData('application/x-sarlote-sticker');
    if (stickerId) {
      const worldPt = screenToWorld(e.clientX, e.clientY);
      createObjectAt('sticker', worldPt, { stickerId });
    }
  };

  const handleImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      const center = screenToWorld(viewportSize.w / 2, viewportSize.h / 2);
      addObject({
        id: generateObjectId('img'),
        type: 'image',
        x: Math.round(center.x - compressed.width / 2),
        y: Math.round(center.y - compressed.height / 2),
        width: compressed.width,
        height: compressed.height,
        rotation: 0,
        src: compressed.src,
        caption: '',
        frameStyle: 'polaroid',
      });
      setActiveTool('select');
    } catch {
      pushToast({ tone: 'error', title: 'Could not load image file' });
    }
  };

  const handleExitToBoards = async () => {
    const record = toBoardRecord();
    if (record) {
      try {
        await saveBoardSnapshot(record);
      } catch {
        // Already cached locally
      }
    }
    onBackToBoards();
  };

  // Spatial culling for 60fps with 200+ objects
  const visibleItemIds = useMemo(() => {
    const pad = 280;
    const viewLeft = -camera.x / camera.zoom - pad;
    const viewTop = -camera.y / camera.zoom - pad;
    const viewRight = (viewportSize.w - camera.x) / camera.zoom + pad;
    const viewBottom = (viewportSize.h - camera.y) / camera.zoom + pad;

    return orderedIds.filter((id) => {
      const obj = objectsById[id];
      if (!obj || obj.type === 'connector') return false;
      if (selectedIds.includes(id) || editingObjectId === id) return true;
      return (
        obj.x + obj.width >= viewLeft &&
        obj.x <= viewRight &&
        obj.y + obj.height >= viewTop &&
        obj.y <= viewBottom
      );
    });
  }, [camera.x, camera.y, camera.zoom, editingObjectId, objectsById, orderedIds, selectedIds, viewportSize.h, viewportSize.w]);

  const connectors = useMemo(
    () =>
      orderedIds
        .map((id) => objectsById[id])
        .filter((o): o is Extract<CanvasObject, { type: 'connector' }> =>
          Boolean(o && o.type === 'connector'),
        ),
    [objectsById, orderedIds],
  );

  const bgStyle = getBackgroundStyle(backgroundPattern, backgroundColor, camera);
  const saveLabel =
    saveStatus === 'saving'
      ? 'Saving...'
      : saveStatus === 'offline'
        ? 'Offline · queued'
        : saveStatus === 'error'
          ? 'Retry save'
          : 'Saved';

  const toolbarItems: Array<{
    id: CanvasTool;
    label: string;
    shortcut: string;
    icon: React.ReactNode;
  }> = [
    { id: 'select', label: 'Select', shortcut: 'V', icon: <MousePointer2 className="h-4 w-4" /> },
    { id: 'hand', label: 'Hand', shortcut: 'H', icon: <Hand className="h-4 w-4" /> },
    { id: 'sticky', label: 'Sticky', shortcut: 'S', icon: <StickyIcon className="h-4 w-4" /> },
    { id: 'text', label: 'Text', shortcut: 'T', icon: <Type className="h-4 w-4" /> },
    { id: 'checklist', label: 'Checklist', shortcut: '', icon: <CheckSquare className="h-4 w-4" /> },
    { id: 'shape', label: 'Shape', shortcut: '', icon: <Shapes className="h-4 w-4" /> },
    { id: 'connector', label: 'Arrow', shortcut: '', icon: <MoveUpRight className="h-4 w-4" /> },
    { id: 'image', label: 'Image', shortcut: '', icon: <ImagePlus className="h-4 w-4" /> },
    { id: 'sticker', label: 'Sticker', shortcut: '', icon: <Smile className="h-4 w-4" /> },
    { id: 'frame', label: 'Frame', shortcut: '', icon: <Frame className="h-4 w-4" /> },
    { id: 'deadline_card', label: 'Due card', shortcut: '', icon: <CalendarClock className="h-4 w-4" /> },
  ];

  return (
    <>
      <div
        ref={viewportRef}
        style={bgStyle}
        onPointerDown={handleCanvasPointerDown}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDropOnCanvas}
        className={[
          'no-print relative h-screen w-screen overflow-hidden select-none touch-none',
          spacePressed || activeTool === 'hand'
            ? 'cursor-grab active:cursor-grabbing'
            : activeTool === 'select'
              ? 'cursor-default'
              : 'cursor-crosshair',
        ].join(' ')}
      >
      {/* Hidden image input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageFileSelect}
        className="hidden"
      />

      {/* World transform layer */}
      <div
        style={{
          transform: `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.zoom})`,
          transformOrigin: '0 0',
          willChange: 'transform',
        }}
        className="absolute inset-0 pointer-events-none"
      >
        {/* SVG layer for connectors, snap guides & marquee */}
        <svg className="absolute inset-0 overflow-visible pointer-events-none" width="1" height="1">
          <defs>
            <marker
              id="sarlote-arrow"
              markerWidth="10"
              markerHeight="10"
              refX="8"
              refY="5"
              orient="auto"
            >
              <path d="M0,1 L9,5 L0,9 z" fill="var(--accent)" />
            </marker>
          </defs>

          {connectors.map((conn) => {
            const fromObj = conn.fromId ? objectsById[conn.fromId] : null;
            const toObj = conn.toId ? objectsById[conn.toId] : null;
            const rawToCenter = toObj
              ? { x: toObj.x + toObj.width / 2, y: toObj.y + toObj.height / 2 }
              : conn.toPoint;
            const rawFromCenter = fromObj
              ? { x: fromObj.x + fromObj.width / 2, y: fromObj.y + fromObj.height / 2 }
              : conn.fromPoint;

            const p1 = fromObj ? getEdgeAnchor(fromObj, rawToCenter) : conn.fromPoint;
            const p2 = toObj ? getEdgeAnchor(toObj, rawFromCenter) : conn.toPoint;
            const midX = (p1.x + p2.x) / 2;
            const d = `M ${p1.x} ${p1.y} C ${midX} ${p1.y}, ${midX} ${p2.y}, ${p2.x} ${p2.y}`;
            const isSel = selectedIds.includes(conn.id);

            return (
              <g
                key={conn.id}
                className="pointer-events-auto cursor-pointer"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelectedIds([conn.id]);
                }}
              >
                <path d={d} fill="none" stroke="transparent" strokeWidth={16} />
                <path
                  d={d}
                  fill="none"
                  stroke={isSel ? 'var(--accent)' : conn.strokeHex || 'var(--accent)'}
                  strokeWidth={isSel ? 3.5 : 2.5}
                  strokeLinecap="round"
                  markerEnd="url(#sarlote-arrow)"
                />
              </g>
            );
          })}

          {connectorDraft && (
            <path
              d={`M ${connectorDraft.fromPt.x} ${connectorDraft.fromPt.y} L ${connectorDraft.toPt.x} ${connectorDraft.toPt.y}`}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={2.5}
              strokeDasharray="6 4"
              markerEnd="url(#sarlote-arrow)"
            />
          )}

          {/* Snap-to-align guides */}
          {snapGuides.map((g, i) =>
            g.orientation === 'v' ? (
              <line
                key={`v-${i}`}
                x1={g.pos}
                y1={-4000}
                x2={g.pos}
                y2={4000}
                stroke="var(--accent)"
                strokeWidth={1.2 / camera.zoom}
                strokeDasharray="5 4"
              />
            ) : (
              <line
                key={`h-${i}`}
                x1={-4000}
                y1={g.pos}
                x2={4000}
                y2={g.pos}
                stroke="var(--accent)"
                strokeWidth={1.2 / camera.zoom}
                strokeDasharray="5 4"
              />
            ),
          )}

          {/* Marquee selection box */}
          {marqueeRect && (
            <rect
              x={marqueeRect.x}
              y={marqueeRect.y}
              width={marqueeRect.w}
              height={marqueeRect.h}
              rx={6 / camera.zoom}
              fill="var(--accent)"
              fillOpacity={0.12}
              stroke="var(--accent)"
              strokeWidth={1.5 / camera.zoom}
            />
          )}
        </svg>

        {/* Interactive Canvas Objects */}
        <div className="pointer-events-auto">
          {visibleItemIds.map((id) => (
            <CanvasItemWrapper
              key={id}
              id={id}
              zoom={camera.zoom}
              onSnapGuidesChange={setSnapGuides}
              onStartConnectorFrom={(objId) => {
                const target = useCanvasStore.getState().objectsById[objId];
                if (!target) return;
                startConnectorDrag(objId, {
                  x: target.x + target.width / 2,
                  y: target.y + target.height / 2,
                });
              }}
              onLongPressContext={(objId, cx, cy) => {
                const currentSel = useCanvasStore.getState().selectedIds;
                if (!currentSel.includes(objId)) {
                  setSelectedIds([objId]);
                }
                setContextMenu({ objectId: objId, x: cx, y: cy });
              }}
            />
          ))}
        </div>
      </div>

      {/* TOP-LEFT FLOATING BAR: Back + Editable Board Title + Save Indicator + Background Picker */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed top-4 left-4 z-30 flex items-center gap-2 rounded-[16px] bg-[var(--bg-surface)]/92 backdrop-blur-md border border-[var(--border-hairline)] shadow-[var(--shadow-card)] px-2.5 py-1.5"
      >
        <button
          type="button"
          onClick={() => void handleExitToBoards()}
          aria-label="Back to boards"
          className="h-9 px-2.5 rounded-[10px] inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Boards</span>
        </button>

        <div className="h-5 w-px bg-[var(--border-hairline)]" />

        {editingTitle ? (
          <input
            type="text"
            autoFocus
            value={titleDraft}
            maxLength={80}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={() => {
              setEditingTitle(false);
              if (titleDraft.trim()) setBoardTitle(titleDraft.trim());
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setEditingTitle(false);
                if (titleDraft.trim()) setBoardTitle(titleDraft.trim());
              }
            }}
            className="h-8 px-2 rounded-[8px] bg-[var(--bg-canvas)] border border-[var(--accent)] font-display text-sm font-bold text-[var(--text-primary)] outline-none w-44"
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditingTitle(true)}
            title="Click to rename board"
            className="h-9 px-2 rounded-[8px] font-display text-sm font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] max-w-[180px] truncate cursor-pointer"
          >
            {title}
          </button>
        )}

        <span className="hidden md:inline font-mono-tabular text-[11px] text-[var(--text-muted)] px-1.5 whitespace-nowrap shrink-0">
          {saveLabel}
        </span>

        <button
          type="button"
          onClick={() => {
            setBgPickerOpen((o) => !o);
            setStickerTrayOpen(false);
          }}
          aria-label="Board theme and paper"
          title="Board theme & background"
          className={[
            'h-9 w-9 rounded-[10px] inline-flex items-center justify-center cursor-pointer transition-colors shrink-0',
            bgPickerOpen
              ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
              : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]',
          ].join(' ')}
        >
          <Palette className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label="Board focus goal and pixel art settings"
          title="Focus goal & pixel art"
          className="h-9 w-9 rounded-[10px] inline-flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors shrink-0"
        >
          <Settings2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* TOP-RIGHT FLOATING BAR: Undo/Redo + Zoom Controls + Phase 4 Streak Ring Slot */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed top-4 right-4 z-30 flex items-center gap-1.5 rounded-[16px] bg-[var(--bg-surface)]/92 backdrop-blur-md border border-[var(--border-hairline)] shadow-[var(--shadow-card)] px-2.5 py-1.5"
      >
        <button
          type="button"
          disabled={pastCount === 0}
          onClick={undo}
          aria-label="Undo"
          title="Undo (Ctrl+Z)"
          className="h-9 w-9 rounded-[10px] inline-flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
        >
          <Undo2 className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          disabled={futureCount === 0}
          onClick={redo}
          aria-label="Redo"
          title="Redo (Ctrl+Y)"
          className="h-9 w-9 rounded-[10px] inline-flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
        >
          <Redo2 className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="h-5 w-px bg-[var(--border-hairline)] mx-0.5" />

        <button
          type="button"
          onClick={() =>
            zoomTo(camera.zoom - 0.15, { x: viewportSize.w / 2, y: viewportSize.h / 2 })
          }
          aria-label="Zoom out"
          className="h-9 w-8 rounded-[10px] inline-flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
        >
          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => zoomTo(1, { x: viewportSize.w / 2, y: viewportSize.h / 2 })}
          title="Reset zoom to 100%"
          className="h-9 px-2 rounded-[10px] font-mono-tabular text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer whitespace-nowrap shrink-0"
        >
          {Math.round(camera.zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() =>
            zoomTo(camera.zoom + 0.15, { x: viewportSize.w / 2, y: viewportSize.h / 2 })
          }
          aria-label="Zoom in"
          className="h-9 w-8 rounded-[10px] inline-flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => fitToScreen(viewportSize.w, viewportSize.h)}
          aria-label="Fit board to screen"
          title="Fit content"
          className="hidden sm:inline-flex h-9 w-9 rounded-[10px] items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <div className="h-5 w-px bg-[var(--border-hairline)] mx-0.5 hidden sm:block" />

        {/* Per-board Deadlines Panel Toggle */}
        <button
          type="button"
          onClick={() => {
            setDeadlinesOpen((v) => {
              if (v) setLinkingDeadlineId(null);
              return !v;
            });
          }}
          aria-label="Board deadlines"
          title="Board deadlines"
          className={[
            'h-9 px-2.5 rounded-[10px] inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0',
            deadlinesOpen
              ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
              : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]',
          ].join(' ')}
        >
          <Calendar className="h-4 w-4" aria-hidden="true" />
          <span className="hidden md:inline">Deadlines</span>
          {pendingDeadlineCount > 0 && (
            <span
              className={[
                'font-mono-tabular text-[11px] font-bold px-1.5 py-0.5 rounded-[6px]',
                deadlinesOpen
                  ? 'bg-black/15 text-current'
                  : 'bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]',
              ].join(' ')}
            >
              {pendingDeadlineCount}
            </span>
          )}
        </button>

        <RemindersPopover
          deadlines={Object.values(deadlinesById)}
          onSelectDeadline={(d: DeadlineRecord) => {
            if (d.boardId === boardId) {
              setDeadlinesOpen(true);
              if (d.linkedObjectId) {
                focusObject(d.linkedObjectId, viewportSize.w, viewportSize.h);
              }
            }
          }}
        />

        {/* Daily Focus & Pixel-Art Streak Ring */}
        <StreakProgressWidget
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenCompletionReveal={() => setCompletionOpen(true)}
          onTodayActiveSecondsChange={setTodayActiveSeconds}
        />
      </div>

      {/* BOTTOM-CENTER PILL TOOLBAR */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-1.5 max-w-[96vw] overflow-x-auto"
      >
        {toolbarItems.map((item) => {
          const isActive =
            activeTool === item.id ||
            (item.id === 'sticker' && stickerTrayOpen) ||
            (item.id === 'shape' && shapeMenuOpen);

          return (
            <button
              key={item.id}
              type="button"
              title={item.shortcut ? `${item.label} (${item.shortcut})` : item.label}
              aria-label={item.label}
              onClick={() => {
                if (item.id === 'image') {
                  fileInputRef.current?.click();
                  return;
                }
                if (item.id === 'sticker') {
                  setStickerTrayOpen((o) => !o);
                  setShapeMenuOpen(false);
                  setBgPickerOpen(false);
                  return;
                }
                if (item.id === 'shape') {
                  setShapeMenuOpen((o) => !o);
                  setStickerTrayOpen(false);
                  setActiveTool('shape');
                  return;
                }
                setStickerTrayOpen(false);
                setShapeMenuOpen(false);
                setActiveTool(item.id);
              }}
              className={[
                'h-10 px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
                isActive
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]',
              ].join(' ')}
            >
              {item.icon}
              <span className="hidden lg:inline">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Shape Sub-Menu Popover */}
      {shapeMenuOpen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 rounded-[16px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-2"
        >
          {(
            [
              { kind: 'rounded_rect', label: 'Box', icon: <Square className="h-4 w-4" /> },
              { kind: 'circle', label: 'Circle', icon: <Circle className="h-4 w-4" /> },
              { kind: 'heart', label: 'Heart', icon: <Heart className="h-4 w-4" /> },
              { kind: 'star', label: 'Star', icon: <Star className="h-4 w-4" /> },
              { kind: 'cloud', label: 'Cloud', icon: <Cloud className="h-4 w-4" /> },
            ] as const
          ).map((s) => (
            <button
              key={s.kind}
              type="button"
              onClick={() => {
                setActiveShapeKind(s.kind);
                setActiveTool('shape');
                setShapeMenuOpen(false);
                const center = screenToWorld(viewportSize.w / 2, viewportSize.h / 2);
                createObjectAt('shape', center, { shapeKind: s.kind });
              }}
              className={[
                'h-10 px-3 rounded-[10px] inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer',
                activeShapeKind === s.kind
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                  : 'hover:bg-[var(--bg-subtle)]',
              ].join(' ')}
            >
              {s.icon}
              <span>{s.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Long-press / Right-Click Context Menu */}
      {contextMenu && (() => {
        const ctxIds = selectedIds.includes(contextMenu.objectId)
          ? selectedIds
          : [contextMenu.objectId];
        const ctxSet = new Set(ctxIds);
        const canUp = orderedIds.some(
          (id, idx) => ctxSet.has(id) && idx < orderedIds.length - 1 && !ctxSet.has(orderedIds[idx + 1]),
        );
        const canDown = orderedIds.some(
          (id, idx) => ctxSet.has(id) && idx > 0 && !ctxSet.has(orderedIds[idx - 1]),
        );
        const allCtxLocked = ctxIds.every((id) => Boolean(objectsById[id]?.locked));

        return (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              left: Math.min(viewportSize.w - 196, Math.max(8, contextMenu.x)),
              top: Math.min(viewportSize.h - 330, Math.max(8, contextMenu.y)),
            }}
            className="fixed z-50 w-46 rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-1.5 space-y-0.5"
          >
            <button
              type="button"
              onClick={() => {
                copySelected();
                setContextMenu(null);
              }}
              className="w-full h-8 px-2.5 rounded-[8px] text-left text-xs font-medium hover:bg-[var(--bg-subtle)] flex items-center gap-2 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy</span>
            </button>
            <button
              type="button"
              disabled={clipboardCount === 0}
              onClick={() => {
                pasteClipboard();
                setContextMenu(null);
              }}
              className="w-full h-8 px-2.5 rounded-[8px] text-left text-xs font-medium hover:bg-[var(--bg-subtle)] disabled:opacity-35 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
            >
              <Clipboard className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Paste</span>
            </button>
            <button
              type="button"
              onClick={() => {
                duplicateSelected();
                setContextMenu(null);
              }}
              className="w-full h-8 px-2.5 rounded-[8px] text-left text-xs font-medium hover:bg-[var(--bg-subtle)] flex items-center gap-2 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Duplicate</span>
            </button>

            <div className="my-1 h-px bg-[var(--border-hairline)]" />

            <button
              type="button"
              disabled={!canUp}
              onClick={() => {
                bringToFront(ctxIds);
                setContextMenu(null);
              }}
              className="w-full h-8 px-2.5 rounded-[8px] text-left text-xs font-medium hover:bg-[var(--bg-subtle)] disabled:opacity-35 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
            >
              <ArrowUpToLine className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bring to front</span>
            </button>
            <button
              type="button"
              disabled={!canUp}
              onClick={() => {
                bringForward(ctxIds);
                setContextMenu(null);
              }}
              className="w-full h-8 px-2.5 rounded-[8px] text-left text-xs font-medium hover:bg-[var(--bg-subtle)] disabled:opacity-35 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
            >
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bring forward</span>
            </button>
            <button
              type="button"
              disabled={!canDown}
              onClick={() => {
                sendBackward(ctxIds);
                setContextMenu(null);
              }}
              className="w-full h-8 px-2.5 rounded-[8px] text-left text-xs font-medium hover:bg-[var(--bg-subtle)] disabled:opacity-35 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
            >
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Send backward</span>
            </button>
            <button
              type="button"
              disabled={!canDown}
              onClick={() => {
                sendToBack(ctxIds);
                setContextMenu(null);
              }}
              className="w-full h-8 px-2.5 rounded-[8px] text-left text-xs font-medium hover:bg-[var(--bg-subtle)] disabled:opacity-35 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
            >
              <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Send to back</span>
            </button>

            <div className="my-1 h-px bg-[var(--border-hairline)]" />

            <button
              type="button"
              onClick={() => {
                toggleLockSelected();
                setContextMenu(null);
              }}
              className="w-full h-8 px-2.5 rounded-[8px] text-left text-xs font-medium hover:bg-[var(--bg-subtle)] flex items-center gap-2 cursor-pointer"
            >
              {allCtxLocked ? (
                <>
                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Unlock</span>
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Lock</span>
                </>
              )}
            </button>
            <button
              type="button"
              disabled={allCtxLocked}
              onClick={() => {
                deleteSelected();
                setContextMenu(null);
              }}
              className="w-full h-8 px-2.5 rounded-[8px] text-left text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger-soft)] disabled:opacity-35 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Delete</span>
            </button>
          </div>
        );
      })()}

      {/* Floating Panels */}
      <BackgroundPickerPanel open={bgPickerOpen} onClose={() => setBgPickerOpen(false)} />
      <StickerTrayPanel
        open={stickerTrayOpen}
        onClose={() => setStickerTrayOpen(false)}
        onInsertSticker={(stickerId) => {
          const center = screenToWorld(viewportSize.w / 2, viewportSize.h / 2);
          createObjectAt('sticker', center, { stickerId });
          setStickerTrayOpen(false);
        }}
      />
      {!deadlinesOpen && <ContextInspectorPanel />}
      <DeadlinesPanel
        open={deadlinesOpen}
        onClose={() => setDeadlinesOpen(false)}
        onFocusObject={(objectId) => focusObject(objectId, viewportSize.w, viewportSize.h)}
        onAddDeadlineCard={() => {
          const center = screenToWorld(viewportSize.w / 2, viewportSize.h / 2);
          createObjectAt('deadline_card', center);
          setDeadlinesOpen(false);
        }}
      />
      <Minimap viewportWidth={viewportSize.w} viewportHeight={viewportSize.h} />

      <BoardSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        dailyGoalMinutes={dailyGoalMinutes}
        pendingGoalMinutes={pendingGoalMinutes}
        todayActiveSeconds={todayActiveSeconds}
        artId={artId}
        paletteId={paletteId}
        unlockedRegionIds={unlockedRegionIds}
        onSaveSettings={(patch) => {
          setBoardArtProgress(patch);
          pushToast({
            tone: 'success',
            title: 'Board settings updated',
            description:
              patch.pendingGoalMinutes && todayActiveSeconds > 0
                ? `Daily goal will switch to ${patch.pendingGoalMinutes}m starting tomorrow.`
                : undefined,
          });
        }}
      />

      {boardId && (
        <CompletionRevealModal
          open={completionOpen}
          onClose={() => setCompletionOpen(false)}
          board={{
            id: boardId,
            title,
            themeId,
            artId,
            paletteId,
            unlockedRegionIds,
            completedAtMs,
            motivationText,
          }}
          onSaveMotivation={(text) => setBoardArtProgress({ motivationText: text })}
          onRequestPrint={() => {
            window.setTimeout(() => window.print(), 80);
          }}
        />
      )}
    </div>

    <PrintablePoster
      title={title}
      artId={artId}
      paletteId={paletteId}
      unlockedRegionIds={unlockedRegionIds}
      completedAtMs={completedAtMs}
      motivationText={motivationText}
    />
    </>
  );
}
