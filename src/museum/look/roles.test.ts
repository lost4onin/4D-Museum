import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MUSEUM_MILESTONES } from '@/models';
import { buildModel } from '../modelItem';
import { roleForColor, roleOf } from './roles';

describe('roleForColor', () => {
  it('sorts the old model colours into the four materials', () => {
    expect(roleForColor(new THREE.Color('#fbbf24'))).toBe('gold');
    expect(roleForColor(new THREE.Color('#1f2937'))).toBe('lacquer');
    expect(roleForColor(new THREE.Color('#3b82f6'))).toBe('ice');
    expect(roleForColor(new THREE.Color('#f2efe8'))).toBe('porcelain');
  });
});

describe('roleOf', () => {
  it('trusts a named role, and guesses the rest', () => {
    const named = new THREE.MeshStandardMaterial({ color: '#000000' });
    named.userData.role = 'gold';
    expect(roleOf(named)).toBe('gold');
    expect(roleOf(new THREE.MeshBasicMaterial())).toBe('glow');
    expect(roleOf(new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.4 }))).toBe('ice');
    expect(roleOf(new THREE.MeshStandardMaterial({ color: '#d4a017' }))).toBe('gold');
  });
});

describe('every model', () => {
  it.each(MUSEUM_MILESTONES.map((m) => [m.id]))('%s is drawn in at most 4 calls, on the shared materials', (id) => {
    const parts: THREE.Mesh[] = [];
    buildModel(id).traverse((o) => {
      if (o instanceof THREE.Mesh) parts.push(o);
    });
    expect(parts.length).toBeGreaterThan(0);
    expect(parts.length).toBeLessThanOrEqual(4);
    for (const p of parts) expect((p.material as THREE.Material).userData.shared).toBe(true);
  });
});
