import { qrPlaceholderCells } from '@/lib/landing/qr';
import { DiamondDivider, Icon } from './icons';
import Image from 'next/image';
import Link from 'next/link';
import { BRAND } from '@/content/brand';
import { BrandLogo } from './BrandLogo';

const QR_CELLS = 25;
const qrCells = qrPlaceholderCells(2026, QR_CELLS);

/** Placeholder QR (the Brandak QR design replaces it). */
function QrPlaceholder() {
  const s = 84 / QR_CELLS;
  return (
    <svg role="img" aria-label="QR code provisoire pour ouvrir le musée sur mobile" width="84" height="84" viewBox="0 0 84 84" fill="#0B1433">
      {qrCells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x * s} y={y * s} width={s + 0.05} height={s + 0.05} />
      ))}
    </svg>
  );
}

/** The landing page (artboard "01 · Accueil"); it later falls flat to become the entrance mat. */
export function Landing({ onEnter }: Readonly<{ onEnter: () => void }>) {
  return (
    <div className="landing__page" data-landing-page>
      <div className="landing__frame landing__frame--outer" aria-hidden="true" />
      <div className="landing__frame landing__frame--inner" aria-hidden="true" />

      <header className="landing__header">
        <div className="landing__brand">
          <BrandLogo className="landing__logo" size={48} />
          <span className="landing__team">{BRAND.teamName}</span>
        </div>
        <nav aria-label="Liens secondaires" className="landing__nav">
          <Link href="/visite" className="landing__link">
            <Icon name="access" size={18} />
            <span>Visite accessible</span>
          </Link>
          <Link href="/mcp" className="landing__link landing__link--outlined">
            <Icon name="bot" size={18} />
            <span>Pour les IA : MCP</span>
          </Link>
        </nav>
      </header>

      <div className="landing__main">
        <p className="landing__event">
          <Icon name="crown" size={19} strokeWidth={1.5} color="var(--accent)" />
          <span>
            Nuit de l’Info 2026 · 20<sup>e</sup> édition
          </span>
        </p>
        <h1 className="landing__title">
          Musée des Réussites{' '}
          <br />
          de l’Humanité
        </h1>
        <div className="landing__divider">
          <DiamondDivider />
        </div>
        <p className="landing__story">« Nous revenons de 2046. Nos souvenirs s’effacent : visitez vite. »</p>
        <div className="landing__cta-row">
          <button type="button" className="btn-primary landing__enter" onClick={onEnter}>
            Entrer au musée
            <Icon name="arrow-down" strokeWidth={2} />
          </button>
          <p className="landing__years" aria-label="de 2006 à 2046">
            <span aria-hidden="true">2006</span>
            <svg className="landing__years-arrow" aria-hidden="true" viewBox="0 0 72 20" width="72" height="20" fill="none">
              <path d="M2 10h66M58 2l10 8-10 8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span aria-hidden="true">2046</span>
          </p>
        </div>
      </div>

      <span className="landing__crown" aria-hidden="true">
        <Icon name="crown" size={420} strokeWidth={0.7} color="var(--accent)" />
      </span>

      <div className="landing__qr">
        {BRAND.qrSrc ? (
          <Image src={BRAND.qrSrc} alt="QR code vers le musée" width={84} height={84} unoptimized />
        ) : (
          <QrPlaceholder />
        )}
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
