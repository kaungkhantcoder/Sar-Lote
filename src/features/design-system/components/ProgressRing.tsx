import { useReducedMotion } from 'framer-motion';
import { Snowflake } from 'lucide-react';

export interface ProgressRingProps {
  currentMinutes: number;
  goalMinutes: number;
  freezesAvailable?: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
}

export function ProgressRing({
  currentMinutes,
  goalMinutes,
  freezesAvailable = 1,
  size = 132,
  strokeWidth = 10,
  label = 'Daily active focus',
}: ProgressRingProps) {
  const prefersReducedMotion = useReducedMotion();
  const safeGoal = Math.max(1, goalMinutes);
  const clamped = Math.max(0, currentMinutes);
  const ratio = Math.min(1, clamped / safeGoal);
  const percent = Math.round(ratio * 100);
  const goalMet = clamped >= safeGoal;

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);

  return (
    <div className="inline-flex items-center gap-5">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeGoal}
        aria-valuenow={Math.min(clamped, safeGoal)}
        className="relative inline-flex items-center justify-center shrink-0"
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--border-hairline)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{
              transition: prefersReducedMotion
                ? 'none'
                : 'stroke-dashoffset 280ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono-tabular text-2xl font-semibold text-[var(--text-primary)] leading-none">
            {clamped}
          </span>
          <span className="font-mono-tabular text-xs text-[var(--text-muted)] mt-1">
            / {safeGoal} min
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="font-display text-base font-semibold text-[var(--text-primary)]">
          {goalMet ? 'Goal reached for today' : `${safeGoal - Math.min(clamped, safeGoal)} min to daily reveal`}
        </p>
        <p className="text-xs text-[var(--text-muted)] font-mono-tabular">
          {percent}% complete · Gentle mode
        </p>
        <p className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] pt-0.5">
          <Snowflake className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
          <span className="font-mono-tabular">{freezesAvailable}</span>
          <span>streak freeze ready</span>
        </p>
      </div>
    </div>
  );
}
