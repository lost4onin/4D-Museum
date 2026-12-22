import { describe, expect, it } from 'vitest';
import { CAPTION_TEXT, captionPhase, captionTimings, unmasks } from './caption';
import { dreamRequested, dreamWords, isDreamHour } from './dream';
import { EGG } from './index';
import { isSunPraise, SUN_REPLIES, sunReply } from './praise';
import {
  appreciate,
  appreciationLabel,
  parseAppreciations,
  placeCard,
  SOAPSTONES,
  soapstoneView,
  soapstoneWorld,
  VISIBLE,
} from './soapstone';
import { ACHIEVEMENTS } from '../achievements/definitions';

describe('caption', () => {
  it('unmasks only a suspected machine', () => {
    expect(unmasks('machine')).toBe(true);
    expect(unmasks('human')).toBe(false);
    expect(unmasks('unknown')).toBe(false);
    expect(CAPTION_TEXT).toBe('VOUS ÊTES DÉMASQUÉ');
  });
  it('runs in, holds, out, then is done', () => {
    const t = captionTimings(false);
    expect(t).toEqual({ in: 1500, hold: 2500, out: 800 });
    expect(captionPhase(0, t)).toBe('in');
    expect(captionPhase(1500, t)).toBe('hold');
    expect(captionPhase(3999, t)).toBe('hold');
    expect(captionPhase(4000, t)).toBe('out');
    expect(captionPhase(4800, t)).toBe('done');
  });
  it('is shorter with reduced motion', () => {
    const r = captionTimings(true);
    const n = captionTimings(false);
    expect(r.in + r.hold + r.out).toBeLessThan(n.in + n.hold + n.out);
  });
});

describe('sun praise', () => {
  it.each(['louange au soleil', 'Louange au Soleil !', 'LOUANGE AU SOLEIL', 'louange à la soleil', '\[T]/', '[T]/', 'bonjour [T]/ voilà'])(
    'detects %s',
    (text) => expect(isSunPraise(text)).toBe(true),
  );
  it.each(['bonjour', 'le soleil est chaud', 'louange', 'T/', '[T]x'])('ignores %s', (text) => expect(isSunPraise(text)).toBe(false));
  it('cycles through its replies', () => {
    expect(sunReply(0)).toBe(SUN_REPLIES[0]);
    expect(sunReply(SUN_REPLIES.length)).toBe(SUN_REPLIES[0]);
    expect(sunReply(-1)).toBe(SUN_REPLIES[SUN_REPLIES.length - 1]);
  });
});

describe('dream', () => {
  it('is the 3 am hour', () => {
    expect(isDreamHour(new Date(2026, 11, 10, 3, 30))).toBe(true);
    expect(isDreamHour(new Date(2026, 11, 10, 4, 0))).toBe(false);
    expect(isDreamHour(new Date(2026, 11, 10, 2, 59))).toBe(false);
  });
  it('can be requested', () => {
    expect(dreamRequested('?reve=1')).toBe(true);
    expect(dreamRequested('?reve=0')).toBe(false);
    expect(dreamRequested('')).toBe(false);
  });
  it('colours the words and keeps the spaces', () => {
    const words = dreamWords('Prouvez-moi que vous');
    expect(words.map((w) => w.text).join('')).toBe('Prouvez-moi que vous');
    const real = words.filter((w) => w.text.trim());
    expect(real).toHaveLength(3);
    expect(new Set(real.map((w) => w.color)).size).toBe(3);
  });
});

describe('soapstone', () => {
  const world = soapstoneWorld(20, -1);
  it('sits on the road side of the column, before it', () => {
    expect(world.x).toBeLessThan(0);
    expect(Math.abs(world.x)).toBeLessThan(4.6);
    expect(world.d).toBeLessThan(20);
  });
  it('shows within range only', () => {
    expect(soapstoneView(world, world.d - 1, 900, 1440, 900)).toBeNull();
    expect(soapstoneView(world, world.d + 5, 900, 1440, 900)).toBeNull();
    expect(soapstoneView(world, world.d - 40, 900, 1440, 900)).toBeNull();
    const near = soapstoneView(world, world.d - 6, 900, 1440, 900);
    expect(near?.opacity).toBe(1);
    expect(near?.x).toBeLessThan(720);
    const far = soapstoneView(world, world.d - 15, 900, 1440, 900);
    expect(far?.opacity).toBeGreaterThan(0);
    expect(far?.opacity).toBeLessThan(1);
    expect(VISIBLE.fade).toBeLessThan(VISIBLE.max);
  });
  it('is hidden when off screen', () => {
    expect(soapstoneView(world, world.d - 3, 900, 300, 900)).toBeNull();
  });
  it('counts appreciations locally and survives bad storage', () => {
    expect(parseAppreciations(null)).toEqual({ counts: {} });
    expect(parseAppreciations('{oops')).toEqual({ counts: {} });
    expect(parseAppreciations('{"counts":{"a":2,"b":"x","c":-1}}')).toEqual({ counts: { a: 2 } });
    const once = appreciate({ counts: {} }, 'a');
    expect(appreciate(once, 'a').counts.a).toBe(2);
    expect(appreciationLabel(0)).toContain('cet appareil');
    expect(appreciationLabel(1)).toBe('Vous l’avez apprécié');
    expect(appreciationLabel(3)).toBe('Vous l’avez apprécié 3 fois');
  });
  it('has several distinct messages on distinct columns', () => {
    expect(SOAPSTONES.length).toBeGreaterThanOrEqual(5);
    expect(new Set(SOAPSTONES.map((m) => m.id)).size).toBe(SOAPSTONES.length);
    expect(new Set(SOAPSTONES.map((m) => m.leftIndex)).size).toBe(SOAPSTONES.length);
  });
  it('keeps the card inside the viewport and off plaques', () => {
    const view = { w: 400, h: 800 };
    const card = { w: 240, h: 110 };
    const edge = placeCard({ x: 20, y: 400 }, card, view);
    expect(edge).toEqual({ shift: 8 - (20 - 120), side: 'above' });
    expect(placeCard({ x: 395, y: 400 }, card, view).shift).toBeLessThan(0);
    expect(placeCard({ x: 200, y: 60 }, card, view).side).toBe('below');
    const plaque = { left: 100, right: 300, top: 250, bottom: 330 };
    expect(placeCard({ x: 200, y: 400 }, card, view, [plaque]).side).toBe('below');
    expect(placeCard({ x: 200, y: 400 }, card, view, []).side).toBe('above');
  });
});

describe('egg ids', () => {
  it('each has a real, secret achievement', () => {
    for (const id of Object.values(EGG)) {
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      expect(def?.hidden).toBe(true);
      expect(def?.rule).toEqual({ kind: 'easter', id });
      expect(def?.name).not.toMatch(/Trouvaille/);
    }
  });
});
