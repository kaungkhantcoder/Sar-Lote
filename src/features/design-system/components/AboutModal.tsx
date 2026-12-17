import { ExternalLink, HeartHandshake } from 'lucide-react';
import { CREATOR_URL } from '../../../lib/config.ts';
import { Modal } from './Modal.tsx';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export function AboutModal({ open, onClose }: AboutModalProps) {
  return (
    <Modal open={open} onClose={onClose} title="About Sar Lote">
      <div className="space-y-4">
        <p className="text-sm text-[var(--text-muted)] leading-relaxed">
          Sar Lote is a playful visual study workspace combining flexible boards, gentle deadlines,
          and daily pixel-art progress.
        </p>

        <div className="rounded-[16px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-4 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)] flex items-center justify-center shrink-0">
              <HeartHandshake className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                Contact the creator
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Share feedback, bug notes, or ideas directly with the maker.
              </p>
            </div>
          </div>

          <a
            href={CREATOR_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="h-9 px-3.5 rounded-[10px] bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 hover:brightness-105 transition"
          >
            <span>Visit</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </Modal>
  );
}
