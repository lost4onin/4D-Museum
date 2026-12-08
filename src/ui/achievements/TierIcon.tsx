import type { Tier } from '@/lib/achievements/types';

const GLYPH: Record<Tier, React.ReactNode> = {
  bronze: <circle cx="14" cy="14" r="1.7" />,
  silver: (
    <>
      <circle cx="11" cy="14" r="1.6" />
      <circle cx="17" cy="14" r="1.6" />
    </>
  ),
  gold: (
    <>
      <circle cx="14" cy="11" r="1.5" />
      <circle cx="11" cy="16" r="1.5" />
      <circle cx="17" cy="16" r="1.5" />
    </>
  ),
  secret: <path d="M12 12.2a2.2 2.2 0 1 1 3.3 1.9c-.8.4-1.3 1-1.3 1.8M14 18.4h.01" fill="none" strokeWidth="1.5" />,
  platinum: <path d="M9 17.5h10M9.6 15l-.9-4.5 3.2 2.4L14 9.5l2.1 3.4 3.2-2.4-.9 4.5z" fill="none" strokeWidth="1.3" />,
};

/** A lozenge with a mark per tier (dots, riddle, crown), so the tier never relies on colour alone. */
export function TierIcon({ tier, locked = false, size = 34 }: Readonly<{ tier: Tier; locked?: boolean; size?: number }>) {
  return (
    <svg
      aria-hidden="true"
      className={`ach-tier ach-tier--${tier}${locked ? ' ach-tier--locked' : ''}`}
      width={size}
      height={size}
      viewBox="0 0 28 28"
    >
      <path className="ach-tier__shape" d="M14 1.5 26.5 14 14 26.5 1.5 14z" />
      <g className="ach-tier__glyph">{GLYPH[tier]}</g>
    </svg>
  );
}
