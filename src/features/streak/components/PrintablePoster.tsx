import { getPixelArtById } from '../pixelArtData.ts';
import { PixelArtCanvas } from './PixelArtCanvas.tsx';

interface PrintablePosterProps {
  title: string;
  artId: string;
  paletteId: string;
  unlockedRegionIds: number[];
  completedAtMs?: number | null;
  motivationText?: string;
}

export function PrintablePoster({
  title,
  artId,
  paletteId,
  unlockedRegionIds,
  completedAtMs,
  motivationText,
}: PrintablePosterProps) {
  const art = getPixelArtById(artId);
  const dateLabel = new Date(completedAtMs ?? Date.now()).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="print-only-poster hidden">
      <div className="w-[540px] rounded-[28px] border-2 border-slate-200 bg-white p-10 text-center space-y-6">
        <p className="font-mono-tabular text-xs font-bold uppercase tracking-widest text-emerald-700">
          Sar Lote · 30 Days Complete
        </p>

        <div className="mx-auto w-[340px] h-[340px] rounded-[24px] bg-stone-50 border border-stone-200 flex items-center justify-center">
          <PixelArtCanvas
            artId={artId}
            paletteId={paletteId}
            unlockedRegionIds={unlockedRegionIds}
            size={288}
          />
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-3xl font-extrabold text-slate-900">
            {title}
          </h1>
          <p className="font-mono-tabular text-xs text-slate-500">
            {art.name} · Completed {dateLabel}
          </p>
        </div>

        {motivationText && motivationText.trim() && (
          <blockquote className="pt-2 border-t border-stone-200 text-base italic font-medium text-emerald-800">
            &ldquo;{motivationText.trim()}&rdquo;
          </blockquote>
        )}
      </div>
    </div>
  );
}
