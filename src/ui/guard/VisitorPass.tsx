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

/** The corner pass (264 × 76): a button that reopens the guard. */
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
      <span className={`mini-pass__strip mini-pass__strip--${kind}`}>
        <Icon name={VERDICT_ICON[kind]} size={26} strokeWidth={1.8} />
      </span>
      <span className="mini-pass__body">
        <span className="mini-pass__kicker">PASS VISITEUR / 2046</span>
        <span className="mini-pass__verdict">{PASS_LABEL[kind]}</span>
        <span className="mini-pass__action">{action}</span>
      </span>
    </button>
  );
}
