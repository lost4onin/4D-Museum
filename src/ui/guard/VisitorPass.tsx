import { barcodeLayout, formatPassDate, PASS_LABEL, passDetail, type PassKind, type VisitorPass } from '@/modules/guard/pass';
import { BrandLogo } from '../BrandLogo';
import { Icon, type IconName } from '../icons';

export const VERDICT_ICON: Record<PassKind, IconName> = {
  human: 'human',
  machine: 'bot',
  unknown: 'question',
  none: 'minus',
};

/** Verdict icon in a rotated lozenge: colour, pictogram and label always go together. */
export function VerdictLozenge({ kind, size = 58 }: Readonly<{ kind: PassKind; size?: number }>) {
  return (
    <span className={`lozenge lozenge--${kind}`} style={{ width: size, height: size }} aria-hidden="true">
      <span className="lozenge__icon">
        <Icon name={VERDICT_ICON[kind]} size={Math.round(size * 0.48)} strokeWidth={1.8} />
      </span>
    </span>
  );
}

function Barcode({ number }: Readonly<{ number: string }>) {
  const { bars, width } = barcodeLayout(number);
  return (
    <svg aria-hidden="true" width={width} height="26" viewBox={`0 0 ${width} 26`} fill="currentColor">
      {bars.map(({ x, w }) => (
        <rect key={x} x={x} y="0" width={w} height="26" />
      ))}
    </svg>
  );
}

/** The large pass: the Brandak "Je participe à…" card turned into a museum visitor pass. */
export function PassCard({ pass }: Readonly<{ pass: VisitorPass }>) {
  return (
    <figure className="pass" aria-label={`Pass visiteur : ${PASS_LABEL[pass.kind]}`}>
      <div className="pass__band">
        <span className="pass__band-title">MUSÉE 2046 / PASS</span>
        <BrandLogo className="pass__logo" size={22} />
      </div>
      <div className="pass__body">
        <span className="pass__event">JE VISITE LE MUSÉE 2046</span>
        <VerdictLozenge kind={pass.kind} size={78} />
        <span className="pass__verdict">{PASS_LABEL[pass.kind]}</span>
        <span className="pass__detail">{passDetail(pass)}</span>
      </div>
      <div className="pass__tear" aria-hidden="true" />
      <figcaption className="pass__foot">
        <span className="pass__number-block">
          <span className="pass__number">N° {pass.number}</span>
          <span className="pass__date">Nuit de l’Info / {formatPassDate(pass.issuedAt)}</span>
        </span>
        <Barcode number={pass.number} />
      </figcaption>
    </figure>
  );
}

/** « Non contrôlé »: a dashed shield, the check not yet passed. */
function DashedShield({ size }: Readonly<{ size: number }>) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
      <path d="M12 3 5 6v5.5c0 4.3 3 7.9 7 9.5 4-1.6 7-5.2 7-9.5V6z" strokeDasharray="2.6 2.4" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * The corner pass: navy glass like the other HUD controls, the verdict's lozenge (icon + label, never colour alone),
 * a button that reopens the guard. On narrow screens it collapses to a 44 px lozenge with the verdict as a tooltip.
 */
export function MiniPass({ pass, onOpen }: Readonly<{ pass: VisitorPass | null; onOpen: () => void }>) {
  const kind: PassKind = pass?.kind ?? 'none';
  const action = kind === 'none' ? 'Passer le contrôle' : 'Rejouer contre le Gardien';
  return (
    <button
      type="button"
      className="mini-pass"
      aria-haspopup="dialog"
      aria-label={`Pass visiteur : ${PASS_LABEL[kind]}. ${action}`}
      onClick={onOpen}
    >
      <span className={`mini-pass__lozenge mini-pass__lozenge--${kind}`} aria-hidden="true">
        <span className="mini-pass__icon">
          {kind === 'none' ? <DashedShield size={18} /> : <Icon name={VERDICT_ICON[kind]} size={18} strokeWidth={1.9} />}
        </span>
      </span>
      <span className="mini-pass__body" aria-hidden="true">
        <span className="mini-pass__verdict">{PASS_LABEL[kind]}</span>
        <span className="mini-pass__action">{action}</span>
      </span>
      <span className="mini-pass__tip" aria-hidden="true">
        {PASS_LABEL[kind]}
      </span>
    </button>
  );
}
