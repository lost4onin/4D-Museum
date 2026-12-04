'use client';

import { Html } from '@react-three/drei';

/** The glass plaque beside the final item once the museum is dark: it invites the visitor to examine it. */
export function HintPlaque({ position }: Readonly<{ position: [number, number, number] }>) {
  return (
    <Html position={position} distanceFactor={5} zIndexRange={[30, 10]} pointerEvents="none">
      <div className="hint-plaque">
        <div className="hint-plaque__leader" />
        <div className="hint-plaque__box glass">
          <span className="hint-plaque__title">Vérité ou intox ?</span>
          <span className="hint-plaque__text">
            Approchez… <span className="hint-plaque__muted">Cliquez pour examiner</span>
          </span>
        </div>
      </div>
    </Html>
  );
}
