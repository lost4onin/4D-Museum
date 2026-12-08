import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, ACHIEVEMENT_IDS, TIER_LABEL, definitionOf } from './definitions';
import { LONG_TRAVEL_YEARS, deriveEvents, yearOfId } from './derive';
import { EMPTY_STATE, progressOf, reduce, unlockedCount } from './reducer';
import type { AchievementEvent, AchievementState } from './types';
import { EXHIBITS } from '@/content/exhibits';

const noon = new Date(2026, 11, 8, 12, 0).getTime();
const night = new Date(2026, 11, 8, 2, 0).getTime();

function run(events: AchievementEvent[], now = noon, from: AchievementState = EMPTY_STATE) {
  let state = from;
  const unlocked: string[] = [];
  for (const e of events) {
    const r = reduce(state, e, { now });
    state = r.state;
    unlocked.push(...r.unlocked);
  }
  return { state, unlocked };
}

describe('definitions', () => {
  it('has unique ids, short names, one platinum and three reserved eggs', () => {
    expect(new Set(ACHIEVEMENT_IDS).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS) expect(a.name.split(/\s+/).length).toBeLessThanOrEqual(4);
    expect(ACHIEVEMENTS.filter((a) => a.tier === 'platinum')).toHaveLength(1);
    expect(ACHIEVEMENTS.filter((a) => a.rule.kind === 'easter')).toHaveLength(3);
    expect(ACHIEVEMENTS.filter((a) => a.tier === 'secret').every((a) => a.hidden)).toBe(true);
    expect(Object.keys(TIER_LABEL)).toHaveLength(5);
    expect(definitionOf('plan')?.tier).toBe('bronze');
    expect(definitionOf('nope')).toBeUndefined();
  });
});

describe('derive', () => {
  it('reads years from ids', () => {
    expect(yearOfId('2030-ville-eponge')).toBe(2030);
    expect(yearOfId('abc')).toBeUndefined();
  });
  it('derives page facts', () => {
    expect(deriveEvents({ type: 'page.viewed', path: '/visite' }).map((e) => e.type)).toEqual(['page.viewed', 'visite.opened']);
    expect(deriveEvents({ type: 'page.viewed', path: '/visite/x' }).map((e) => e.type)).toContain('visite.opened');
    expect(deriveEvents({ type: 'page.viewed', path: '/mcp' }).map((e) => e.type)).toContain('mcp.page.viewed');
    expect(deriveEvents({ type: 'page.viewed', path: '/' })).toHaveLength(1);
    expect(deriveEvents({ type: 'page.viewed', path: '/gardien' })).toHaveLength(1);
    expect(deriveEvents({ type: 'page.viewed', path: '/nimporte' }).map((e) => e.type)).toContain('page.missing');
  });
  it('derives long travels only', () => {
    const far = deriveEvents({ type: 'travel.started', from: '2007-smartphone', to: '2039-fusion' });
    expect(far[1]).toEqual({ type: 'travel.long', span: 32 });
    expect(deriveEvents({ type: 'travel.started', from: '2007-a', to: `${2007 + LONG_TRAVEL_YEARS - 1}-b` })).toHaveLength(1);
    expect(deriveEvents({ type: 'travel.started', from: 'x', to: '2039-b' })).toHaveLength(1);
    expect(deriveEvents({ type: 'map.opened' })).toHaveLength(1);
  });
});

describe('reduce', () => {
  it('unlocks a simple event once and stamps the date', () => {
    const a = reduce(EMPTY_STATE, { type: 'map.opened' }, { now: noon });
    expect(a.unlocked).toEqual(['plan']);
    expect(a.state.unlocked.plan).toBe(noon);
    const b = reduce(a.state, { type: 'map.opened' }, { now: noon + 1 });
    expect(b.unlocked).toEqual([]);
    expect(b.state).toBe(a.state);
  });
  it('returns the same state for an unrelated event', () => {
    const r = reduce(EMPTY_STATE, { type: 'exhibit.hovered', id: 'x' }, { now: noon });
    expect(r.state).toBe(EMPTY_STATE);
    expect(reduce(EMPTY_STATE, { type: 'achievement.unlocked', id: 'plan' }, { now: noon }).state).toBe(EMPTY_STATE);
  });
  it('matches fields and minimums', () => {
    expect(run([{ type: 'exhibit.opened', id: 'a', future: false, final: false }]).unlocked).toEqual(['premier-cartel']);
    expect(run([{ type: 'exhibit.opened', id: 'a', future: true, final: false }]).unlocked).toEqual(['premier-cartel', 'futur']);
    expect(run([{ type: 'exhibit.spun', id: 'a', turns: 0.5 }]).unlocked).toEqual([]);
    expect(run([{ type: 'exhibit.spun', id: 'a', turns: 1 }]).unlocked).toEqual(['tour-complet']);
  });
  it('rewards each guard verdict and the skip', () => {
    expect(run([{ type: 'guard.verdict', kind: 'human', confidence: 90 }]).unlocked).toEqual(['papiers-en-regle']);
    expect(run([{ type: 'guard.verdict', kind: 'machine', confidence: 90 }]).unlocked).toEqual(['tout-rond-tout-froid']);
    expect(run([{ type: 'guard.verdict', kind: 'unknown', confidence: 40 }]).unlocked).toEqual(['cas-non-classe']);
    expect(run([{ type: 'guard.skipped' }]).unlocked).toEqual(['sans-controle']);
  });
  it('counts distinct cartels and ignores repeats', () => {
    const ids = EXHIBITS.map((e) => e.id);
    const open = (id: string): AchievementEvent => ({ type: 'exhibit.opened', id, future: false, final: false });
    const partial = run([open(ids[0]), open(ids[0]), open(ids[1])]);
    expect(progressOf(definitionOf('lecteur-integral')!, partial.state)).toEqual({ value: 2, target: ids.length });
    const all = run(ids.map(open));
    expect(all.unlocked).toContain('lecteur-integral');
    expect(progressOf(definitionOf('lecteur-integral')!, all.state)).toEqual({ value: ids.length, target: ids.length });
    expect(progressOf(definitionOf('plan')!, all.state)).toBeUndefined();
  });
  it('needs the three detector examples', () => {
    const analyse = (example?: string): AchievementEvent => ({ type: 'detector.analysed', band: 'fiable', score: 80, example });
    expect(run([analyse(), analyse()]).unlocked).toEqual(['detecteur']);
    expect(run([analyse('a'), analyse('b'), analyse('a')]).unlocked).not.toContain('trois-exemples');
    expect(run([analyse('a'), analyse('b'), analyse('c')]).unlocked).toContain('trois-exemples');
  });
  it('follows the end and the walk back, in order', () => {
    expect(run([{ type: 'scroll.start' }]).unlocked).toEqual([]);
    const end = run([{ type: 'scroll.end' }]);
    expect(end.unlocked).toEqual(['au-bout-du-couloir']);
    expect(run([{ type: 'scroll.end' }, { type: 'scroll.start' }]).unlocked).toEqual(['au-bout-du-couloir', 'retour-2006']);
    expect(run([{ type: 'museum.arrived' }]).unlocked).toContain('au-bout-du-couloir');
  });
  it('rewards a night visit only between 0h and 5h', () => {
    expect(run([{ type: 'museum.entered' }], night).unlocked).toEqual(['entree', 'veilleur']);
    expect(run([{ type: 'entrance.crossed' }], noon).unlocked).toEqual(['entree']);
  });
  it('rewards the derived facts', () => {
    expect(run([{ type: 'page.viewed', path: '/visite' }]).unlocked).toEqual(['visite-accessible']);
    expect(run([{ type: 'page.viewed', path: '/mcp' }]).unlocked).toEqual(['mcp']);
    expect(run([{ type: 'page.viewed', path: '/oups' }]).unlocked).toEqual(['salle-fantome']);
    expect(run([{ type: 'entrance.idled' }]).unlocked).toEqual(['statue']);
    expect(run([{ type: 'keyboard.used' }]).unlocked).toEqual(['sans-souris']);
    expect(run([{ type: 'travel.started', from: '2007-x', to: '2045-y' }]).unlocked).toEqual(['grand-voyage']);
    expect(run([{ type: 'map.opened' }]).unlocked).toEqual(['plan']);
  });
  it('listens to easter eggs by id', () => {
    expect(run([{ type: 'easter.found', id: 'egg-2' }]).unlocked).toEqual(['egg-2']);
    expect(run([{ type: 'easter.found', id: 'inconnu' }]).unlocked).toEqual([]);
  });
  it('unlocks the platinum last, when everything else is earned', () => {
    const everything: Record<string, number> = {};
    for (const a of ACHIEVEMENTS) if (a.tier !== 'platinum') everything[a.id] = noon;
    const missingOne = { ...EMPTY_STATE, unlocked: { ...everything } };
    delete missingOne.unlocked['plan'];
    expect(run([{ type: 'exhibit.hovered', id: 'x' }], noon, missingOne).unlocked).toEqual([]);
    const r = run([{ type: 'map.opened' }], noon, missingOne);
    expect(r.unlocked).toEqual(['plan', 'conservateur']);
    expect(unlockedCount(r.state)).toBe(ACHIEVEMENTS.length);
    expect(progressOf(definitionOf('conservateur')!, missingOne)).toEqual({ value: ACHIEVEMENTS.length - 2, target: ACHIEVEMENTS.length - 1 });
  });
});
