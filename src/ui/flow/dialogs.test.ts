import { describe, expect, it } from 'vitest';
import { EMPTY_DIALOGS, releaseDialog, requestDialog } from './dialogs';

describe('dialog queue', () => {
  it('opens the first request and queues the others', () => {
    const a = requestDialog(EMPTY_DIALOGS, 'guard');
    const b = requestDialog(a, 'help');
    expect(b).toEqual({ active: 'guard', queue: ['help'] });
    expect(requestDialog(b, 'help')).toEqual(b);
  });

  it('replaces the open dialog on a "now" request', () => {
    const s = requestDialog({ active: 'guard', queue: ['ending'] }, 'map', 'now');
    expect(s).toEqual({ active: 'map', queue: ['ending'] });
  });

  it('opens the next queued dialog on release', () => {
    expect(releaseDialog({ active: 'guard', queue: ['help', 'ending'] }, 'guard')).toEqual({ active: 'help', queue: ['ending'] });
    expect(releaseDialog({ active: 'guard', queue: ['help'] }, 'help')).toEqual({ active: 'guard', queue: [] });
    expect(releaseDialog(EMPTY_DIALOGS, 'map')).toBe(EMPTY_DIALOGS);
  });
});
