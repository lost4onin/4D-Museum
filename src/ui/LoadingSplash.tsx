import { Icon } from './icons';

/**
 * Shown while the 3D chunk loads: the crown, the museum's name and a thin gold bar that breathes (a still bar under
 * `prefers-reduced-motion`). The load has no measurable progress, so the bar says « working », not « 40 % ».
 */
export function LoadingSplash() {
  return (
    <div className="museum-splash" role="status" aria-live="polite" data-testid="loading-splash">
      <div className="museum-splash__card">
        <Icon name="crown" size={34} strokeWidth={1.4} color="var(--accent)" />
        <p className="museum-splash__title">Musée 2046</p>
        <p className="museum-splash__text">Le musée ouvre ses portes…</p>
        <span className="museum-splash__bar" aria-hidden="true" />
      </div>
    </div>
  );
}
