import { seeded } from '@/lib/random';
import { DiamondDivider, Icon } from './icons';

/** Placeholder QR (the Brandak QR design replaces it): finder squares plus a seeded pattern. */
function QrPlaceholder() {
  const rnd = seeded(2026);
  const cells: [number, number][] = [];
  const n = 25;
  const finder = (x: number, y: number) => x < 7 && y < 7;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const inFinder = finder(x, y) || finder(n - 1 - x, y) || finder(x, n - 1 - y);
      if (inFinder) {
        const fx = x < 7 ? x : n - 1 - x;
        const fy = y < 7 ? y : n - 1 - y;
        const ring = fx === 0 || fx === 6 || fy === 0 || fy === 6;
        const core = fx >= 2 && fx <= 4 && fy >= 2 && fy <= 4;
        if (ring || core) cells.push([x, y]);
      } else if (rnd() < 0.45) {
        cells.push([x, y]);
      }
    }
  }
  const s = 84 / n;
  return (
    <svg role="img" aria-label="QR code provisoire pour ouvrir le musée sur mobile" width="84" height="84" viewBox="0 0 84 84" fill="#0B1433">
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x * s} y={y * s} width={s + 0.05} height={s + 0.05} />
      ))}
    </svg>
  );
}

/** The landing page (artboard "01 · Accueil"); it later falls flat to become the entrance mat. */
export function Landing({ onEnter }: Readonly<{ onEnter: () => void }>) {
  return (
    <div className="landing__page" data-landing-page>
      <svg className="landing__guides" aria-hidden="true" viewBox="0 0 1440 900" preserveAspectRatio="none">
        <g stroke="#0B1433" strokeOpacity=".08" fill="none" vectorEffect="non-scaling-stroke">
          <line x1="0" y1="0" x2="720" y2="450" vectorEffect="non-scaling-stroke" />
          <line x1="1440" y1="0" x2="720" y2="450" vectorEffect="non-scaling-stroke" />
          <line x1="0" y1="900" x2="720" y2="450" vectorEffect="non-scaling-stroke" />
          <line x1="1440" y1="900" x2="720" y2="450" vectorEffect="non-scaling-stroke" />
          <rect x="600" y="375" width="240" height="150" vectorEffect="non-scaling-stroke" />
        </g>
        <line
          x1="0"
          y1="450"
          x2="1440"
          y2="450"
          stroke="var(--accent)"
          strokeOpacity=".35"
          strokeDasharray="14 6 2 6"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="landing__frame landing__frame--outer" aria-hidden="true" />
      <div className="landing__frame landing__frame--inner" aria-hidden="true" />

      <header className="landing__header">
        <div className="landing__brand">
          <div className="landing__logo">LOGO</div>
          <span className="landing__team">Team Name</span>
        </div>
        <nav aria-label="Liens secondaires" className="landing__nav">
          <a href="/visite" className="landing__link">
            <Icon name="access" size={18} />
            <span>Visite accessible</span>
          </a>
          <a href="/mcp" className="landing__link landing__link--outlined">
            <Icon name="bot" size={18} />
            <span>Pour les IA : MCP</span>
          </a>
        </nav>
      </header>

      <div className="landing__main">
        <p className="landing__event">
          <Icon name="crown" size={19} strokeWidth={1.5} color="var(--accent)" />
          <span>
            NUIT DE L’INFO 2026 / 20<sup>e</sup> ÉDITION
          </span>
        </p>
        <h1 className="landing__title">
          Musée des Réussites <br />
          <span className="landing__title-indent">de l’Humanité</span>
        </h1>
        <div className="landing__divider">
          <DiamondDivider />
        </div>
        <p className="landing__story">« Nous revenons de 2046. Nos souvenirs s’effacent : visitez vite. »</p>
        <button type="button" className="btn-primary landing__enter" onClick={onEnter}>
          Entrer au musée
          <Icon name="arrow-down" strokeWidth={2} />
        </button>
      </div>

      <p className="landing__years" aria-label="de 2006 à 2046">
        <span aria-hidden="true">2006</span> <br />
        <span aria-hidden="true" className="landing__years-to">
          → 2046
        </span>
      </p>

      <div className="landing__qr">
        <QrPlaceholder />
        <div className="landing__qr-text">
          <span className="landing__qr-title">Sur votre téléphone</span>
          <span className="landing__qr-hint">Scannez pour visiter en mobile</span>
        </div>
      </div>

      <div className="landing__scroll" aria-hidden="true">
        <span>Faites défiler pour avancer</span>
        <Icon name="arrow-down" size={22} strokeWidth={2} />
      </div>
    </div>
  );
}
