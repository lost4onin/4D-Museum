import { describe, expect, it, vi } from 'vitest';
import { createSpinTracker } from './useVitrineDrag';

describe('createSpinTracker', () => {
  it('reports once, when a full turn is passed in either direction', () => {
    const report = vi.fn();
    const t = createSpinTracker('a', report);
    t.add(Math.PI);
    expect(report).not.toHaveBeenCalled();
    t.add(-Math.PI - 0.1);
    t.add(1);
    expect(report).toHaveBeenCalledTimes(1);
    expect(report.mock.calls[0][0]).toBe('a');
    expect(report.mock.calls[0][1]).toBeGreaterThanOrEqual(1);
  });

  it('does nothing without a work', () => {
    const report = vi.fn();
    createSpinTracker(undefined, report).add(20);
    expect(report).not.toHaveBeenCalled();
  });
});
