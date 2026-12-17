import type { BoardRecord } from '../boards/types.ts';
import { THEME_PALETTES } from '../design-system/index.ts';
import {
  getArtPaletteColors,
  getPixelArtById,
  PIXEL_ART_SIZE,
} from './pixelArtData.ts';

function slugifyTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'sar-lote-art'
  );
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let line = words[0];
  for (let i = 1; i < words.length; i += 1) {
    const test = `${line} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      line = test;
    } else {
      lines.push(line);
      line = words[i];
    }
  }
  lines.push(line);
  return lines;
}

function renderPixelSpriteCanvas(artId: string, paletteId: string): HTMLCanvasElement {
  const art = getPixelArtById(artId);
  const palette = getArtPaletteColors(art.id, paletteId);
  const sprite = document.createElement('canvas');
  sprite.width = PIXEL_ART_SIZE;
  sprite.height = PIXEL_ART_SIZE;
  const sctx = sprite.getContext('2d');
  if (sctx) {
    for (let r = 0; r < PIXEL_ART_SIZE; r += 1) {
      for (let c = 0; c < PIXEL_ART_SIZE; c += 1) {
        const idx = art.grid[r][c];
        if (idx === 0) continue;
        sctx.fillStyle = palette[idx as 1 | 2 | 3 | 4 | 5 | 6] ?? '#1F6F54';
        sctx.fillRect(c, r, 1, 1);
      }
    }
  }
  return sprite;
}

function renderPosterCanvas(
  board: Pick<
    BoardRecord,
    'title' | 'themeId' | 'artId' | 'paletteId' | 'completedAtMs' | 'motivationText'
  >,
  format: 'poster' | 'story',
): HTMLCanvasElement {
  const width = format === 'story' ? 1080 : 1200;
  const height = format === 'story' ? 1920 : 1500;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const theme =
    THEME_PALETTES.find((p) => p.id === board.themeId) ?? THEME_PALETTES[0];
  const swatch = theme.swatches.light;
  const art = getPixelArtById(board.artId);
  const dateLabel = new Date(board.completedAtMs ?? Date.now()).toLocaleDateString(
    'en-US',
    { month: 'short', day: 'numeric', year: 'numeric' },
  );

  // Desk paper background with soft dots
  ctx.fillStyle = swatch.canvas;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(27, 30, 26, 0.08)';
  const step = 36;
  for (let y = step / 2; y < height; y += step) {
    for (let x = step / 2; x < width; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Outer card
  const padX = format === 'story' ? 84 : 110;
  const padY = format === 'story' ? 150 : 100;
  const cardW = width - padX * 2;
  const cardH = height - padY * 2;

  ctx.save();
  ctx.shadowColor = 'rgba(27, 30, 26, 0.12)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 16;
  drawRoundedRect(ctx, padX, padY, cardW, cardH, 48);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, padX, padY, cardW, cardH, 48);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(27, 30, 26, 0.1)';
  ctx.stroke();

  // Header brand + badge
  ctx.fillStyle = swatch.accent;
  ctx.font = '700 32px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SAR LOTE · 30 DAYS COMPLETE', width / 2, padY + 96);

  // Inner frame for pixel art
  const artBoxSize = format === 'story' ? 680 : 640;
  const artBoxX = (width - artBoxSize) / 2;
  const artBoxY = format === 'story' ? padY + 170 : padY + 145;
  drawRoundedRect(ctx, artBoxX, artBoxY, artBoxSize, artBoxSize, 36);
  ctx.fillStyle = swatch.canvas;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(27, 30, 26, 0.08)';
  ctx.stroke();

  // Crisp nearest-neighbor scaled pixel art
  const sprite = renderPixelSpriteCanvas(board.artId, board.paletteId);
  const drawSize = format === 'story' ? 544 : 512; // Exact integer multiple of 32 (17x / 16x)
  const drawX = Math.round((width - drawSize) / 2);
  const drawY = Math.round(artBoxY + (artBoxSize - drawSize) / 2);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, drawX, drawY, drawSize, drawSize);

  // Board Title + Art Name + Date
  const textStartY = artBoxY + artBoxSize + 92;
  ctx.fillStyle = swatch.ink;
  ctx.font = '800 54px "Bricolage Grotesque", system-ui, sans-serif';
  const titleLines = wrapTextLines(ctx, board.title, cardW - 120).slice(0, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, textStartY + idx * 62);
  });

  const subY = textStartY + titleLines.length * 62 + 18;
  ctx.fillStyle = '#585D55';
  ctx.font = '600 28px "JetBrains Mono", monospace';
  ctx.fillText(`${art.name} · Completed ${dateLabel}`, width / 2, subY);

  // Motivation quote
  const motivation = (board.motivationText ?? '').trim();
  if (motivation) {
    ctx.fillStyle = swatch.accent;
    ctx.font = 'italic 600 36px "Plus Jakarta Sans", system-ui, sans-serif';
    const quoteLines = wrapTextLines(ctx, `"${motivation}"`, cardW - 140).slice(0, 3);
    quoteLines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, subY + 86 + idx * 48);
    });
  }

  return canvas;
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not encode PNG poster'));
    }, 'image/png');
  });
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadPosterPng(
  board: Pick<
    BoardRecord,
    'title' | 'themeId' | 'artId' | 'paletteId' | 'completedAtMs' | 'motivationText'
  >,
): Promise<void> {
  const canvas = renderPosterCanvas(board, 'poster');
  const blob = await canvasToBlob(canvas);
  triggerBlobDownload(blob, `sar-lote-${slugifyTitle(board.title)}-poster.png`);
}

export async function shareOrDownloadStory(
  board: Pick<
    BoardRecord,
    'title' | 'themeId' | 'artId' | 'paletteId' | 'completedAtMs' | 'motivationText'
  >,
): Promise<'shared' | 'downloaded'> {
  const canvas = renderPosterCanvas(board, 'story');
  const blob = await canvasToBlob(canvas);
  const filename = `sar-lote-${slugifyTitle(board.title)}-story.png`;
  const file = new File([blob], filename, { type: 'image/png' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: `${board.title} · Sar Lote 30-Day Art`,
        text: board.motivationText || `Completed 30 study days on "${board.title}"!`,
        files: [file],
      });
      return 'shared';
    } catch {
      // User dismissed share sheet -> fall back to download
    }
  }

  triggerBlobDownload(blob, filename);
  return 'downloaded';
}
