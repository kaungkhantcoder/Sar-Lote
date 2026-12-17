import type { ReactNode } from 'react';

export interface SurfaceCardProps {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  footer?: ReactNode;
  elevation?: 'flat' | 'raised';
  padding?: 'compact' | 'comfortable';
  className?: string;
  children: ReactNode;
}

export function SurfaceCard({
  title,
  subtitle,
  action,
  footer,
  elevation = 'flat',
  padding = 'comfortable',
  className = '',
  children,
}: SurfaceCardProps) {
  const padClass = padding === 'compact' ? 'p-4' : 'p-6';
  const surfaceDepth =
    elevation === 'raised'
      ? 'shadow-[var(--shadow-card)] border border-[var(--border-hairline)]'
      : 'border border-[var(--border-hairline)]';

  return (
    <section
      className={[
        'bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-[14px] transition-colors duration-150',
        surfaceDepth,
        padClass,
        className,
      ].join(' ')}
    >
      {(title || subtitle || action) && (
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="min-w-0">
            {title && (
              <h3 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="mt-1 text-sm text-[var(--text-muted)] leading-relaxed">{subtitle}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}

      <div>{children}</div>

      {footer && (
        <div className="mt-5 pt-4 border-t border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
          {footer}
        </div>
      )}
    </section>
  );
}
