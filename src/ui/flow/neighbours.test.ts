import { describe, expect, it } from 'vitest';
import { EXHIBITS } from '@/content/exhibits';
import { neighbours, visitingOrder } from './neighbours';

describe('neighbours', () => {
  it('orders by year with the coda last', () => {
    const order = visitingOrder(EXHIBITS);
    expect(order.at(-1)?.final).toBe(true);
  });
  it('finds the work before and after', () => {
    const order = visitingOrder(EXHIBITS);
    expect(neighbours(EXHIBITS, order[0].id)).toEqual({ prev: undefined, next: order[1] });
    expect(neighbours(EXHIBITS, order.at(-1)!.id).next).toBeUndefined();
    expect(neighbours(EXHIBITS, 'nope')).toEqual({});
  });
});
