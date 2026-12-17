import { motion, useReducedMotion } from 'framer-motion';
import { CalendarClock, Lock } from 'lucide-react';
import { memo, useMemo, useRef, useState } from 'react';
import { formatDeadlineCountdown } from '../../deadlines/deadlineEngine.ts';
import { useDeadlineStore } from '../../deadlines/deadlineStore.ts';
import { useDesignSystemStore } from '../../design-system/index.ts';
import { normalizeTimezone } from '../../streak/streakEngine.ts';
import { useCanvasStore } from '../canvasStore.ts';
import type { CanvasObject } from '../types.ts';
import { CanvasObjectRenderer } from './CanvasObjectRenderer.tsx';

export interface SnapGuideLine {
  orientation: 'v' | 'h';
  pos: number;
}

interface CanvasItemWrapperProps {
  id: string;
  zoom: number;
  onStartConnectorFrom: (objectId: string) => void;
  onLongPressContext: (objectId: string, clientX: number, clientY: number) => void;
  onSnapGuidesChange: (guides: SnapGuideLine[]) => void;
}

function getAllCanvasObjects(): CanvasObject[] {
  const { orderedIds, objectsById } = useCanvasStore.getState();
  return orderedIds
    .map((oid) => objectsById[oid])
    .filter((o): o is CanvasObject => Boolean(o && o.type !== 'connector'));
}

export const CanvasItemWrapper = memo(function CanvasItemWrapper({
  id,
  zoom,
  onStartConnectorFrom,
  onLongPressContext,
  onSnapGuidesChange,
}: CanvasItemWrapperProps) {
  const obj = useCanvasStore((s) => s.objectsById[id]);
  const isSelected = useCanvasStore((s) => s.selectedIds.includes(id));
  const isEditing = useCanvasStore((s) => s.editingObjectId === id);
  const activeTool = useCanvasStore((s) => s.activeTool);

  const setSelectedIds = useCanvasStore((s) => s.setSelectedIds);
  const toggleSelection = useCanvasStore((s) => s.toggleSelection);
  const setEditingObjectId = useCanvasStore((s) => s.setEditingObjectId);
  const pushHistoryCheckpoint = useCanvasStore((s) => s.pushHistoryCheckpoint);
  const updateObjectsBatch = useCanvasStore((s) => s.updateObjectsBatch);
  const updateObject = useCanvasStore((s) => s.updateObject);
  const duplicateSelected = useCanvasStore((s) => s.duplicateSelected);

  const prefersReducedMotion = useReducedMotion();
  const [isDragging, setIsDragging] = useState(false);
  const [dragTilt, setDragTilt] = useState(0);
  const longPressTimerRef = useRef<number | null>(null);

  const deadlinesById = useDeadlineStore((s) => s.deadlinesById);
  const linkingDeadlineId = useDeadlineStore((s) => s.linkingDeadlineId);
  const setLinkingDeadlineId = useDeadlineStore((s) => s.setLinkingDeadlineId);
  const updateDeadline = useDeadlineStore((s) => s.updateDeadline);
  const pushToast = useDesignSystemStore((s) => s.pushToast);
  const storeTimezone = useDesignSystemStore((s) => s.timezone);
  const timezone = useMemo(() => normalizeTimezone(storeTimezone), [storeTimezone]);

  const linkedDeadlines = useMemo(
    () =>
      Object.values(deadlinesById)
        .filter((d) => d.linkedObjectId === id)
        .sort((a, b) => a.dueAt - b.dueAt),
    [deadlinesById, id],
  );
  const primaryDeadline =
    linkedDeadlines.find((d) => d.status !== 'done') ?? linkedDeadlines[0] ?? null;

  if (!obj || obj.type === 'connector') return null;
  const isLocked = Boolean(obj.locked);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeTool === 'hand') return;
    if (activeTool === 'connector') {
      e.stopPropagation();
      onStartConnectorFrom(id);
      return;
    }
    if (linkingDeadlineId) {
      e.stopPropagation();
      const targetId = linkingDeadlineId;
      setLinkingDeadlineId(null);
      void updateDeadline(targetId, { linkedObjectId: id }).then((updated) => {
        if (updated) {
          pushToast({
            tone: 'success',
            title: `Linked "${updated.title}"`,
            description: 'Tap the deadline row anytime to jump right here.',
          });
        }
      });
      return;
    }
    if (isEditing) {
      e.stopPropagation();
      return;
    }

    e.stopPropagation();

    if (e.pointerType === 'touch') {
      clearLongPress();
      const cx = e.clientX;
      const cy = e.clientY;
      longPressTimerRef.current = window.setTimeout(() => {
        onLongPressContext(id, cx, cy);
      }, 520);
    }

    const store = useCanvasStore.getState();

    // Group-aware selection: include group siblings when selecting an object with groupId
    const groupSiblings = obj.groupId
      ? getAllCanvasObjects()
          .filter((o) => o.groupId === obj.groupId)
          .map((o) => o.id)
      : [id];

    let activeSelection = store.selectedIds;

    if (e.shiftKey) {
      if (groupSiblings.length > 1) {
        const allSelected = groupSiblings.every((sid) => activeSelection.includes(sid));
        const next = allSelected
          ? activeSelection.filter((sid) => !groupSiblings.includes(sid))
          : Array.from(new Set([...activeSelection, ...groupSiblings]));
        setSelectedIds(next);
      } else {
        toggleSelection(id);
      }
      activeSelection = useCanvasStore.getState().selectedIds;
    } else if (!activeSelection.includes(id)) {
      setSelectedIds(groupSiblings);
      activeSelection = groupSiblings;
    }

    // Locked items can be selected (so the user can unlock them), but cannot be moved
    if (isLocked) return;

    // Alt+drag duplicates before moving
    if (e.altKey) {
      const cloned = duplicateSelected({ x: 0, y: 0 });
      if (cloned.length > 0) {
        activeSelection = cloned;
      }
    } else {
      pushHistoryCheckpoint();
    }

    const moveIds = new Set<string>(
      activeSelection.filter((sid) => !store.objectsById[sid]?.locked),
    );
    for (const selId of activeSelection) {
      const selObj = store.objectsById[selId];
      if (selObj?.type === 'frame' && !selObj.locked) {
        for (const candidate of getAllCanvasObjects()) {
          if (candidate.id === selObj.id || candidate.type === 'frame' || candidate.locked) continue;
          const cx = candidate.x + candidate.width / 2;
          const cy = candidate.y + candidate.height / 2;
          if (
            cx >= selObj.x &&
            cx <= selObj.x + selObj.width &&
            cy >= selObj.y &&
            cy <= selObj.y + selObj.height
          ) {
            moveIds.add(candidate.id);
          }
        }
      }
    }

    if (moveIds.size === 0) return;

    const startMouseX = e.clientX;
    const startMouseY = e.clientY;
    const initialPositions = new Map<string, { x: number; y: number }>();
    const currentObjects = useCanvasStore.getState().objectsById;
    moveIds.forEach((mid) => {
      const item = currentObjects[mid];
      if (item) initialPositions.set(mid, { x: item.x, y: item.y });
    });

    const primaryInit = initialPositions.get(id) ?? { x: obj.x, y: obj.y };
    const others = getAllCanvasObjects().filter((o) => !moveIds.has(o.id));

    let lastClientX = startMouseX;
    setIsDragging(true);

    const handleMove = (moveEvent: PointerEvent) => {
      if (
        Math.abs(moveEvent.clientX - startMouseX) > 4 ||
        Math.abs(moveEvent.clientY - startMouseY) > 4
      ) {
        clearLongPress();
      }

      const rawDx = (moveEvent.clientX - startMouseX) / zoom;
      const rawDy = (moveEvent.clientY - startMouseY) / zoom;

      let snapDx = rawDx;
      let snapDy = rawDy;
      const guides: SnapGuideLine[] = [];

      const targetLeft = primaryInit.x + rawDx;
      const targetCenterX = targetLeft + obj.width / 2;
      const targetTop = primaryInit.y + rawDy;
      const targetCenterY = targetTop + obj.height / 2;

      const threshold = 7 / zoom;
      for (const other of others) {
        const otherCenterX = other.x + other.width / 2;
        if (Math.abs(targetCenterX - otherCenterX) < threshold) {
          snapDx = otherCenterX - obj.width / 2 - primaryInit.x;
          guides.push({ orientation: 'v', pos: otherCenterX });
          break;
        }
        if (Math.abs(targetLeft - other.x) < threshold) {
          snapDx = other.x - primaryInit.x;
          guides.push({ orientation: 'v', pos: other.x });
          break;
        }
      }

      for (const other of others) {
        const otherCenterY = other.y + other.height / 2;
        if (Math.abs(targetCenterY - otherCenterY) < threshold) {
          snapDy = otherCenterY - obj.height / 2 - primaryInit.y;
          guides.push({ orientation: 'h', pos: otherCenterY });
          break;
        }
        if (Math.abs(targetTop - other.y) < threshold) {
          snapDy = other.y - primaryInit.y;
          guides.push({ orientation: 'h', pos: other.y });
          break;
        }
      }

      onSnapGuidesChange(guides);

      const vx = moveEvent.clientX - lastClientX;
      lastClientX = moveEvent.clientX;
      if (!prefersReducedMotion) {
        setDragTilt(Math.max(-5, Math.min(5, vx * 0.35)));
      }

      const patches: Array<{ id: string; patch: Partial<CanvasObject> }> = [];
      initialPositions.forEach((pos, mid) => {
        patches.push({
          id: mid,
          patch: { x: Math.round(pos.x + snapDx), y: Math.round(pos.y + snapDy) },
        });
      });
      updateObjectsBatch(patches);
    };

    const handleUp = () => {
      clearLongPress();
      setIsDragging(false);
      setDragTilt(0);
      onSnapGuidesChange([]);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleResizePointerDown = (
    corner: 'nw' | 'ne' | 'se' | 'sw',
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    e.stopPropagation();
    if (isLocked) return;
    pushHistoryCheckpoint();
    const startX = e.clientX;
    const startY = e.clientY;
    const init = { x: obj.x, y: obj.y, width: obj.width, height: obj.height };
    const minW = obj.type === 'sticker' ? 64 : 110;
    const minH = obj.type === 'sticker' ? 64 : 56;

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / zoom;
      const dy = (ev.clientY - startY) / zoom;
      let nextX = init.x;
      let nextY = init.y;
      let nextW = init.width;
      let nextH = init.height;

      if (corner.includes('e')) nextW = Math.max(minW, init.width + dx);
      if (corner.includes('s')) nextH = Math.max(minH, init.height + dy);
      if (corner.includes('w')) {
        const clampedW = Math.max(minW, init.width - dx);
        nextX = init.x + (init.width - clampedW);
        nextW = clampedW;
      }
      if (corner.includes('n')) {
        const clampedH = Math.max(minH, init.height - dy);
        nextY = init.y + (init.height - clampedH);
        nextH = clampedH;
      }

      if (obj.type === 'sticker') {
        const size = Math.max(nextW, nextH);
        nextW = size;
        nextH = size;
      }

      updateObject(id, {
        x: Math.round(nextX),
        y: Math.round(nextY),
        width: Math.round(nextW),
        height: Math.round(nextH),
      });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleRotatePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (isLocked) return;
    pushHistoryCheckpoint();
    const rect = e.currentTarget.parentElement?.getBoundingClientRect();
    if (!rect) return;
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const onMove = (ev: PointerEvent) => {
      const angleRad = Math.atan2(ev.clientY - centerY, ev.clientX - centerX);
      let deg = Math.round((angleRad * 180) / Math.PI + 90);
      if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
      updateObject(id, { rotation: deg });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const visualRotation = obj.rotation + dragTilt;
  const itemOpacity = obj.opacity ?? 1;

  return (
    <motion.div
      data-canvas-object={id}
      initial={prefersReducedMotion ? false : { scale: 0.86, opacity: 0 }}
      animate={{
        scale: isDragging && !prefersReducedMotion ? 1.02 : 1,
        opacity: itemOpacity,
        rotate: visualRotation,
      }}
      whileHover={prefersReducedMotion || isDragging || isLocked ? undefined : { y: -2 }}
      transition={{
        type: 'spring',
        stiffness: 420,
        damping: 26,
        mass: 0.7,
      }}
      onPointerDown={handlePointerDown}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onLongPressContext(id, e.clientX, e.clientY);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (!isLocked && obj.type !== 'sticker') {
          setEditingObjectId(id);
        }
      }}
      style={{
        position: 'absolute',
        left: obj.x,
        top: obj.y,
        width: obj.width,
        height: obj.height,
        zIndex: obj.type === 'frame' ? obj.zIndex : obj.zIndex + 10,
        filter: isDragging ? 'drop-shadow(0 16px 24px rgba(0,0,0,0.18))' : undefined,
      }}
      className={[
        'group select-none touch-none',
        activeTool === 'hand'
          ? 'cursor-grab'
          : isLocked
            ? 'cursor-not-allowed'
            : isEditing
              ? 'cursor-text'
              : 'cursor-move',
      ].join(' ')}
    >
      <CanvasObjectRenderer obj={obj} isEditing={isEditing && !isLocked} />

      {primaryDeadline && (() => {
        const badge = formatDeadlineCountdown(primaryDeadline, Date.now(), timezone);
        const badgeColors =
          badge.tone === 'overdue'
            ? 'bg-[var(--warning-soft)] text-[var(--warning)] border-[var(--warning)]/40'
            : badge.tone === 'soon'
              ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
              : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]';
        return (
          <div
            title={`${primaryDeadline.title} · ${badge.label}`}
            className={[
              'pointer-events-none absolute -top-3 -right-2 z-20 h-6 px-2 rounded-full border shadow-xs flex items-center gap-1 text-[10px] font-semibold whitespace-nowrap',
              badgeColors,
            ].join(' ')}
          >
            <CalendarClock className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{badge.shortBadge}</span>
          </div>
        );
      })()}

      {isSelected && (
        <div
          aria-hidden="true"
          className={[
            'pointer-events-none absolute -inset-1.5 rounded-[18px] border-2',
            isLocked ? 'border-dashed border-[var(--warning)]' : 'border-[var(--accent)]',
          ].join(' ')}
        >
          {isLocked ? (
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 h-6 px-2 rounded-full bg-[var(--bg-surface)] border border-[var(--warning)] text-[var(--warning)] shadow-xs flex items-center gap-1 text-[10px] font-semibold">
              <Lock className="h-3 w-3" />
              <span>Locked</span>
            </div>
          ) : (
            <>
              <div className="absolute -top-6 left-1/2 -translate-x-1/2 h-4 w-0.5 bg-[var(--accent)]" />
              <button
                type="button"
                aria-label="Rotate object"
                onPointerDown={handleRotatePointerDown}
                className="pointer-events-auto absolute -top-9 left-1/2 -translate-x-1/2 h-4 w-4 rounded-full bg-[var(--bg-surface)] border-2 border-[var(--accent)] shadow-sm cursor-grab active:cursor-grabbing hover:scale-125 transition-transform"
              />

              {(['nw', 'ne', 'se', 'sw'] as const).map((corner) => {
                const posClass =
                  corner === 'nw'
                    ? '-top-2 -left-2 cursor-nwse-resize'
                    : corner === 'ne'
                      ? '-top-2 -right-2 cursor-nesw-resize'
                      : corner === 'se'
                        ? '-bottom-2 -right-2 cursor-nwse-resize'
                        : '-bottom-2 -left-2 cursor-nesw-resize';
                return (
                  <button
                    key={corner}
                    type="button"
                    aria-label={`Resize ${corner}`}
                    onPointerDown={(e) => handleResizePointerDown(corner, e)}
                    className={[
                      'pointer-events-auto absolute h-3.5 w-3.5 rounded-full bg-[var(--bg-surface)] border-2 border-[var(--accent)] shadow-sm hover:scale-125 transition-transform',
                      posClass,
                    ].join(' ')}
                  />
                );
              })}
            </>
          )}
        </div>
      )}
    </motion.div>
  );
});
