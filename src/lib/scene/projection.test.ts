import { describe, expect, it } from 'vitest';
import {
  focalPx,
  hfovDeg,
  hingeDistance,
  projectToScreen,
  roadHalfWidth,
  screenToWorld,
  toThreeZ,
  vfovForAspect,
  viewportScene,
} from './projection';

describe('vfovForAspect', () => {
  it('keeps 60° vfov on landscape', () => {
    expect(vfovForAspect(1440 / 900)).toBe(60);
  });

  it('widens vfov on a portrait phone so hfov stays at 66°', () => {
    expect(vfovForAspect(390 / 844)).toBeCloseTo(109.15, 1);
    expect(hfovDeg(vfovForAspect(390 / 844), 390 / 844)).toBeCloseTo(66, 5);
  });
});

describe('focal length and hinge', () => {
  it('focal px at 1440×900 is 779.4', () => {
    expect(focalPx(900, 60)).toBeCloseTo(779.42, 1);
  });

  it('focal px at 390×844 is about 300', () => {
    expect(focalPx(844, vfovForAspect(390 / 844))).toBeCloseTo(300.3, 0);
  });

  it('hinge is 3.12 m at 60°', () => {
    expect(hingeDistance(60)).toBeCloseTo(3.1177, 3);
  });
});

describe('roadHalfWidth', () => {
  it('is 2.88 m at 16:10', () => {
    expect(roadHalfWidth(1440, 900)).toBeCloseTo(2.88, 2);
  });

  it('is 3.2 m at 16:9', () => {
    expect(roadHalfWidth(1920, 1080)).toBeCloseTo(3.2, 2);
  });

  it('clamps to 2.4 on a phone and 3.4 on an ultrawide', () => {
    expect(roadHalfWidth(390, 844)).toBeCloseTo(2.4);
    expect(roadHalfWidth(2560, 1080)).toBeCloseTo(3.4);
  });
});

describe('projectToScreen / screenToWorld', () => {
  it('projects a far point on the axis to the vanishing point', () => {
    const p = projectToScreen({ x: 0, y: 0, d: 1000 }, 0, 779.42, 1440, 900);
    expect(p?.x).toBeCloseTo(720);
    expect(p?.y).toBeCloseTo(450);
  });

  it('projects the hinge floor point to the bottom edge', () => {
    const p = projectToScreen({ x: 0, y: -1.8, d: 0 }, -hingeDistance(60), focalPx(900, 60), 1440, 900);
    expect(p?.y).toBeCloseTo(900, 0);
  });

  it('projects the road border at the hinge to the screen side', () => {
    const v = viewportScene(1440, 900);
    const p = projectToScreen({ x: v.roadHW, y: -1.8, d: 0 }, -v.hinge, v.f, 1440, 900);
    expect(p?.x).toBeCloseTo(1440, 0);
  });

  it('returns null behind or at the camera', () => {
    expect(projectToScreen({ x: 0, y: 0, d: -1 }, 0, 500, 100, 100)).toBeNull();
    expect(projectToScreen({ x: 0, y: 0, d: 0 }, 0, 500, 100, 100)).toBeNull();
  });

  it('screenToWorld inverts projectToScreen', () => {
    const w = screenToWorld(1000, 300, 5, 10, 779.42, 1440, 900);
    expect(w.d).toBeCloseTo(15);
    const s = projectToScreen(w, 10, 779.42, 1440, 900);
    expect(s?.x).toBeCloseTo(1000);
    expect(s?.y).toBeCloseTo(300);
  });
});

describe('viewportScene', () => {
  it('bundles consistent values', () => {
    const v = viewportScene(1440, 900);
    expect(v.aspect).toBeCloseTo(1.6);
    expect(v.vfov).toBe(60);
    expect(v.hfov).toBeCloseTo(85.45, 1);
    expect(v.f).toBeCloseTo(779.42, 1);
    expect(v.hinge).toBeCloseTo(3.1177, 3);
    expect(v.roadHW).toBeCloseTo(2.88, 2);
  });
});

describe('toThreeZ', () => {
  it('maps road distance to -Z', () => {
    expect(toThreeZ(48)).toBe(-48);
  });
});
