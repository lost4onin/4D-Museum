import { describe, expect, it, vi } from 'vitest';
import { createEventBus } from '@/lib/events';
import { startAchievements } from './engine';
import { EMPTY_STATE } from './reducer';

describe('startAchievements', () => {
  it('unlocks from the bus, saves, and announces once', () => {
    const bus = createEventBus();
    const save = vi.fn();
    const seen: string[] = [];
    bus.on('achievement.unlocked', (e) => seen.push(e.id));
    const engine = startAchievements({ bus, save, load: () => EMPTY_STATE, now: () => 42 });
    bus.emit({ type: 'map.opened' });
    bus.emit({ type: 'map.opened' });
    expect(seen).toEqual(['plan']);
    expect(save).toHaveBeenCalledTimes(1);
    expect(engine.state.get().unlocked.plan).toBe(42);
  });
  it('accepts derived facts through feed and stops listening', () => {
    const bus = createEventBus();
    const engine = startAchievements({ bus, save: () => {}, load: () => EMPTY_STATE });
    engine.feed({ type: 'entrance.idled' });
    engine.feed({ type: 'achievement.unlocked', id: 'plan' });
    expect(Object.keys(engine.state.get().unlocked)).toEqual(['statue']);
    engine.stop();
    bus.emit({ type: 'map.opened' });
    expect(engine.state.get().unlocked.plan).toBeUndefined();
  });
  it('uses the default clock, storage and bus without options', () => {
    const engine = startAchievements();
    expect(engine.state.get().v).toBe(1);
    engine.stop();
  });
});
