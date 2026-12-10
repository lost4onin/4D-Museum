/** Stroke icons from the design canvas (24 px grid). */
const PATHS = {
  crown: <path d="M4 18h16M5 15 3.5 7l5 4L12 5l3.5 6 5-4L19 15z" />,
  'arrow-down': <path d="M12 5v14M6 13l6 6 6-6" />,
  'arrow-right': <path d="M5 12h14M13 6l6 6-6 6" />,
  access: (
    <>
      <circle cx="12" cy="4.5" r="1.8" />
      <path d="M5 8.5c4.5 1.2 9.5 1.2 14 0M12 10v4.5M12 14.5 9 21M12 14.5l3 6.5" />
    </>
  ),
  bot: (
    <>
      <rect x="4" y="7" width="16" height="12" rx="3" />
      <path d="M12 7V3.5M8.5 12v1.5M15.5 12v1.5" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="M4 12.5 9.5 18 20 6" />,
  question: (
    <>
      <path d="M9 9a3 3 0 1 1 4.5 2.6c-.9.5-1.5 1.2-1.5 2.2V15" />
      <path d="M12 19h.01" />
    </>
  ),
  warning: (
    <>
      <path d="M12 3.5 21.5 20h-19z" />
      <path d="M12 10v4.5M12 17.5h.01" />
    </>
  ),
  wave: <path d="M3 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0" />,
  lens: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5M12 7.5h.01" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
      <path d="M20 4.5V11h-6.5" />
    </>
  ),
  human: (
    <>
      <circle cx="12" cy="7.5" r="3.5" />
      <path d="M5 20c.8-4 3.6-6 7-6s6.2 2 7 6" />
    </>
  ),
  minus: <path d="M6 12h12" />,
  send: <path d="M4 12 20 4l-5 16-3.5-6.5zM11.5 13.5 20 4" />,
  exit: (
    <>
      <path d="M14 4h5v16h-5" />
      <path d="M10 8l-4 4 4 4M6 12h10" />
    </>
  ),
  paste: (
    <>
      <rect x="6" y="5" width="12" height="15" rx="1.5" />
      <path d="M9 5V3.5h6V5" />
    </>
  ),
  shield: <path d="M12 3 5 6v5.5c0 4.2 3 7.6 7 9.5 4-1.9 7-5.3 7-9.5V6z" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  map: (
    <>
      <path d="M9 4 3 6.5v13.5L9 17.5l6 2.5 6-2.5V4L15 6.5z" />
      <path d="M9 4v13.5M15 6.5V20" />
    </>
  ),
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  size = 20,
  strokeWidth = 1.55,
  color = 'currentColor',
}: Readonly<{ name: IconName; size?: number; strokeWidth?: number; color?: string }>) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0, display: 'block' }}
    >
      {PATHS[name]}
    </svg>
  );
}

/** Gold diamond divider: line, dot, outlined diamond with solid core, dot, line. */
export function DiamondDivider({ width = 230 }: Readonly<{ width?: number }>) {
  const mid = width / 2;
  return (
    <svg aria-hidden="true" width={width} height="14" viewBox={`0 0 ${width} 14`} style={{ display: 'block', color: 'var(--accent)' }}>
      <line x1="0" y1="7" x2={mid - 22} y2="7" stroke="currentColor" strokeWidth="1" />
      <line x1={mid + 22} y1="7" x2={width} y2="7" stroke="currentColor" strokeWidth="1" />
      <circle cx={mid - 16} cy="7" r="1.6" fill="currentColor" />
      <circle cx={mid + 16} cy="7" r="1.6" fill="currentColor" />
      <path d={`M${mid} 1 ${mid + 7} 7 ${mid} 13 ${mid - 7} 7z`} fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d={`M${mid} 4.5 ${mid + 2.5} 7 ${mid} 9.5 ${mid - 2.5} 7z`} fill="currentColor" />
    </svg>
  );
}
