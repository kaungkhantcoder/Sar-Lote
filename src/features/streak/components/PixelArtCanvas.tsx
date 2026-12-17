import { useEffect, useMemo, useRef } from 'react';
import {
  getArtPaletteColors,
  getPixelArtById,
  PIXEL_ART_SIZE,
} from '../pixelArtData.ts';
import { getArtRegionMap, hexToGrayscaleHex } from '../regionPartitioner.ts';

interface PixelArtCanvasProps {
  artId: string;
  paletteId: string;
  unlockedRegionIds: number[];
  bwMode?: boolean;
  highlightRegionId?: number | null;
  size?: number;
  className?: string;
  ariaLabel?: string;
}

export function PixelArtCanvas({
  artId,
  paletteId,
  unlockedRegionIds,
  bwMode = false,
  highlightRegionId = null,
  size = 128,
  className = '',
  ariaLabel,
}: PixelArtCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const art = useMemo(() => getPixelArtById(artId), [artId]);
  const regionMap = useMemo(() => getArtRegionMap(art.id), [art.id]);
  const palette = useMemo(
    () => getArtPaletteColors(art.id, paletteId),
    [art.id, paletteId],
  );
  const originalPalette = art.palettes.original;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, PIXEL_ART_SIZE, PIXEL_ART_SIZE);
    const unlockedSet = new Set(unlockedRegionIds);

    for (let r = 0; r < PIXEL_ART_SIZE; r += 1) {
      for (let c = 0; c < PIXEL_ART_SIZE; c += 1) {
        const colorIdx = art.grid[r][c];
        if (colorIdx === 0) continue;

        const rid = regionMap.regionGrid[r][c];
        const isUnlocked = !bwMode && unlockedSet.has(rid);
        const rawColor =
          palette[colorIdx as 1 | 2 | 3 | 4 | 5 | 6] ?? '#1F6F54';
        const grayBase =
          originalPalette[colorIdx as 1 | 2 | 3 | 4 | 5 | 6] ?? rawColor;

        if (highlightRegionId !== null && rid === highlightRegionId) {
          ctx.fillStyle = rawColor;
        } else {
          ctx.fillStyle = isUnlocked ? rawColor : hexToGrayscaleHex(grayBase);
        }
        ctx.fillRect(c, r, 1, 1);
      }
    }
  }, [art, bwMode, highlightRegionId, originalPalette, palette, regionMap, unlockedRegionIds]);

  return (
    <canvas
      ref={canvasRef}
      width={PIXEL_ART_SIZE}
      height={PIXEL_ART_SIZE}
      aria-label={ariaLabel ?? `${art.name} pixel art`}
      style={{
        width: size,
        height: size,
        imageRendering: 'pixelated',
      }}
      className={className}
    />
  );
}
