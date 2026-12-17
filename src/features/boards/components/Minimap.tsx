import { useCanvasStore } from '../canvasStore.ts';
import type { CanvasObject } from '../types.ts';

interface MinimapProps {
  viewportWidth: number;
  viewportHeight: number;
}

const MAP_W = 156;
const MAP_H = 104;

export function Minimap({ viewportWidth, viewportHeight }: MinimapProps) {
  const orderedIds = useCanvasStore((s) => s.orderedIds);
  const objectsById = useCanvasStore((s) => s.objectsById);
  const camera = useCanvasStore((s) => s.camera);
  const setCamera = useCanvasStore((s) => s.setCamera);

  const items = orderedIds
    .map((id) => objectsById[id])
    .filter((o): o is CanvasObject => Boolean(o && o.type !== 'connector'));

  // Compute bounding box covering both objects and current viewport
  const viewLeft = -camera.x / camera.zoom;
  const viewTop = -camera.y / camera.zoom;
  const viewW = viewportWidth / camera.zoom;
  const viewH = viewportHeight / camera.zoom;

  let minX = viewLeft;
  let minY = viewTop;
  let maxX = viewLeft + viewW;
  let maxY = viewTop + viewH;

  for (const item of items) {
    minX = Math.min(minX, item.x);
    minY = Math.min(minY, item.y);
    maxX = Math.max(maxX, item.x + item.width);
    maxY = Math.max(maxY, item.y + item.height);
  }

  minX -= 160;
  minY -= 160;
  maxX += 160;
  maxY += 160;

  const spanW = Math.max(1, maxX - minX);
  const spanH = Math.max(1, maxY - minY);
  const scale = Math.min(MAP_W / spanW, MAP_H / spanH);

  const handlePointerJump = (e: React.PointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const worldX = clickX / scale + minX;
    const worldY = clickY / scale + minY;
    setCamera({
      ...camera,
      x: viewportWidth / 2 - worldX * camera.zoom,
      y: viewportHeight / 2 - worldY * camera.zoom,
    });
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      aria-label="Board minimap"
      className="hidden sm:block fixed bottom-4 left-4 z-30 rounded-[14px] bg-[var(--bg-surface)]/92 backdrop-blur-md border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-1.5"
    >
      <svg
        width={MAP_W}
        height={MAP_H}
        onPointerDown={handlePointerJump}
        className="block rounded-[10px] bg-[var(--bg-canvas)] cursor-crosshair"
      >
        {items.map((item) => (
          <rect
            key={item.id}
            x={(item.x - minX) * scale}
            y={(item.y - minY) * scale}
            width={Math.max(3, item.width * scale)}
            height={Math.max(3, item.height * scale)}
            rx={1.5}
            fill={item.type === 'frame' ? 'none' : 'var(--accent)'}
            stroke={item.type === 'frame' ? 'var(--text-muted)' : 'none'}
            strokeWidth={0.8}
            opacity={item.type === 'frame' ? 0.5 : 0.45}
          />
        ))}
        <rect
          x={(viewLeft - minX) * scale}
          y={(viewTop - minY) * scale}
          width={Math.max(8, viewW * scale)}
          height={Math.max(8, viewH * scale)}
          rx={2}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={1.5}
        />
      </svg>
    </div>
  );
}
