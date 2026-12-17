export async function compressImageToDataUrl(
  file: Blob,
  maxDimension = 680,
): Promise<{ src: string; width: number; height: number }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const width = Math.max(120, Math.round(img.width * scale));
    const height = Math.max(90, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    ctx.drawImage(img, 0, 0, width, height);
    const src = canvas.toDataURL('image/webp', 0.82);

    // Fit initial card dimensions comfortably on the board
    const cardScale = Math.min(1, 300 / Math.max(width, height));
    return {
      src,
      width: Math.max(160, Math.round(width * cardScale)),
      height: Math.max(120, Math.round(height * cardScale)),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
