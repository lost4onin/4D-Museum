'use client';

import type { Ref } from 'react';
import type { Exhibit } from '@/content/types';

interface LabelProps {
  exhibit: Exhibit;
  hovered?: boolean;
  /** Touch screens: « Touchez » instead of « Cliquez ». */
  coarse?: boolean;
  onActivate?: (id: string) => void;
  onHover?: (id: string, on: boolean) => void;
  labelRef?: Ref<HTMLButtonElement>;
}

/**
 * An exhibit's plaque over the scene: a real button (keyboard reachable) that opens the work like a click on the item.
 * The label layer positions it; hovering or focusing it spins the item and shows the hint.
 */
export function ItemLabel({ exhibit, hovered = false, coarse = false, onActivate, onHover, labelRef }: Readonly<LabelProps>) {
  const id = exhibit.id;
  const classes = ['item-label', hovered && 'item-label--hover', exhibit.future && 'item-label--future'].filter(Boolean);
  return (
    <button
      ref={labelRef}
      type="button"
      className={classes.join(' ')}
      data-label={id}
      aria-label={`${exhibit.year} ${exhibit.title} : examiner l’œuvre`}
      onClick={() => onActivate?.(id)}
      onMouseEnter={() => onHover?.(id, true)}
      onMouseLeave={() => onHover?.(id, false)}
      onFocus={() => onHover?.(id, true)}
      onBlur={() => onHover?.(id, false)}
    >
      <span className="item-label__plaque">
        <span className="item-label__year">{exhibit.year}</span>
        <span className="item-label__title">{exhibit.title}</span>
        {exhibit.future && <span className="item-label__tag">Futur</span>}
      </span>
      {hovered && (
        <span className="item-label__hint" aria-hidden="true">
          {coarse ? 'Touchez pour l’examiner' : 'Cliquez pour l’examiner'}
        </span>
      )}
      <span className="item-label__stem" aria-hidden="true" />
    </button>
  );
}
