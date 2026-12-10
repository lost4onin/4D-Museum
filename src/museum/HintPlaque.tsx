'use client';

import { Html } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { EXHIBITS } from '@/content/exhibits';
import { flightStore, hoverStore, useStore } from '@/ui/stores';

const FINAL_ID = EXHIBITS.find((e) => e.final)?.id;

/** Below this canvas width the plaque leaves the item and sits at the bottom of the screen, always inside it. */
const PHONE_PX = 640;

const COPY = (
  <div className="hint-plaque__box glass">
    <span className="hint-plaque__title">Info ou intox ?</span>
    <span className="hint-plaque__text">Cliquez pour l’essayer</span>
  </div>
);

/**
 * The glass plaque by the final item once the museum is dark: it invites the visitor to try the detector. It steps aside
 * when the item's own label already says « Cliquez pour l’examiner » (hover) or the cartel is open.
 */
export function HintPlaque({ position }: Readonly<{ position: [number, number, number] }>) {
  const width = useThree((s) => s.size.width);
  const hovered = useStore(hoverStore);
  const flight = useStore(flightStore);
  if (hovered === FINAL_ID || flight.status !== 'idle') return null;
  if (width < PHONE_PX) {
    return (
      <Html fullscreen zIndexRange={[30, 10]} pointerEvents="none">
        <div className="hint-plaque hint-plaque--phone">{COPY}</div>
      </Html>
    );
  }
  return (
    <Html position={position} distanceFactor={5} zIndexRange={[30, 10]} pointerEvents="none">
      <div className="hint-plaque">
        <div className="hint-plaque__leader" />
        {COPY}
      </div>
    </Html>
  );
}
