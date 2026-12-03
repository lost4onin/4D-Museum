'use client';

import { Html } from '@react-three/drei';
import type { Exhibit } from '@/content/types';

interface LabelProps {
  exhibit: Exhibit;
  position: [number, number, number];
  hovered?: boolean;
}

/** Small navy-glass plaque floating above an item; grows into the hover hint. */
export function ItemLabel({ exhibit, position, hovered = false }: Readonly<LabelProps>) {
  return (
    <Html position={position} distanceFactor={9} zIndexRange={[30, 10]} pointerEvents="none">
      <div className={`item-label${hovered ? ' item-label--hover' : ''}${exhibit.future ? ' item-label--future' : ''}`}>
        <div className="item-label__plaque">
          <div className="item-label__row">
            <span className="item-label__year">{exhibit.year}</span>
            <span className="item-label__title">{exhibit.title}</span>
            {exhibit.future && <span className="item-label__tag">FUTUR</span>}
          </div>
          {hovered && <div className="item-label__hint">Il tourne sur lui-même / cliquez pour l’attirer</div>}
        </div>
        <div className="item-label__stem" />
      </div>
    </Html>
  );
}
