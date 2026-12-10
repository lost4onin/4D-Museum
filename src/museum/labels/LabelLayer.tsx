'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import * as THREE from 'three';
import { labelOptionsFor, layoutSelected, safeAreaFor, selectLabels, type LabelCandidate, type PlacedLabel } from '@/lib/layout/labels';
import { SCENE } from '@/lib/scene/config';
import { createStore } from '@/lib/store';
import { flightStore, hoverStore, reducedMotion, scrollStore, useStore } from '@/ui/stores';
import { labelAnchors } from '../column/slots';
import { clearHover, hoverExhibit, openExhibit } from '../ExhibitStand';
import { ItemLabel } from '../ItemLabel';

/** Ids of the labels the overlay renders (placed or waiting to be measured). */
export const labelSetStore = createStore<readonly string[]>([]);
const labelEls = new Map<string, HTMLButtonElement>();
/** What each button was last told, so a frame that changes nothing writes nothing to the DOM. */
const lastWrite = new Map<string, string>();
/** Reused frame to frame (one layer per page): the pool only grows to the number of columns. */
const pool: LabelCandidate[] = [];
const candidates: LabelCandidate[] = [];
const keep: string[] = [];

const coarsePointer = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true;

/** A first guess of a label's size before it is measured. */
const estimate = (title: string, phone: boolean) => {
  const w = Math.min(phone ? 224 : 320, 52 + title.length * 7.2);
  return { w, h: phone && title.length > 22 ? 48 : 30 };
};

const onHover = (id: string, on: boolean) => (on ? hoverExhibit(id) : clearHover(id));

/** The DOM side: one button per label, positioned by the layer's frame loop. */
function LabelOverlay() {
  const ids = useSyncExternalStore(labelSetStore.subscribe, labelSetStore.get, labelSetStore.get);
  const hovered = useStore(hoverStore);
  const flight = useStore(flightStore);
  const coarse = useMemo(() => coarsePointer(), []);
  if (flight.status !== 'idle') return null;
  return (
    <>
      {ids.map((id) => {
        const anchor = labelAnchors.get(id);
        if (!anchor) return null;
        return (
          <ItemLabel
            key={id}
            exhibit={anchor.exhibit}
            hovered={hovered === id}
            coarse={coarse}
            onActivate={openExhibit}
            onHover={onHover}
            labelRef={(el) => {
              if (el) labelEls.set(id, el);
              else {
                labelEls.delete(id);
                lastWrite.delete(id);
              }
            }}
          />
        );
      })}
    </>
  );
}

const sameIds = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((v, i) => v === b[i]);

/** Projects every shown anchor to the screen into `candidates` (reusing the pooled objects). */
function collectCandidates(camera: THREE.Camera, v: THREE.Vector3, width: number, height: number, phone: boolean) {
  for (const [id, a] of labelAnchors) {
    if (!a.show) continue;
    v.set(a.x, a.y, a.z).project(camera);
    if (v.z > 1) continue;
    const el = labelEls.get(id);
    const guess = estimate(a.exhibit.title, phone);
    const c = (pool[candidates.length] ??= { id, x: 0, y: 0, depth: 0, side: 0, w: 0, h: 0 });
    c.id = id;
    c.x = ((v.x + 1) / 2) * width;
    c.y = ((1 - v.y) / 2) * height;
    c.depth = a.r;
    c.side = a.side;
    c.w = el?.offsetWidth || guess.w;
    c.h = el?.offsetHeight || guess.h;
    candidates.push(c);
  }
}

/** Moves one button to its place, or hides it; touches the DOM only when something changed. */
function moveLabel(id: string, el: HTMLButtonElement, p: PlacedLabel | undefined) {
  const shown = p ? '1' : '0';
  if (el.dataset.shown !== shown) el.dataset.shown = shown;
  if (!p) return;
  const css = `${p.left.toFixed(1)}|${p.top.toFixed(1)}|${p.stemX.toFixed(1)}|${p.stem.toFixed(1)}`;
  if (lastWrite.get(id) === css) return;
  lastWrite.set(id, css);
  el.style.transform = `translate3d(${p.left.toFixed(1)}px, ${p.top.toFixed(1)}px, 0)`;
  el.style.setProperty('--stem-x', `${p.stemX.toFixed(1)}px`);
  el.style.setProperty('--stem', `${p.stem.toFixed(1)}px`);
}

/**
 * One overlay layer for every exhibit label. Each frame it projects the stands' anchors, lays the labels out (nearest
 * first, inside the safe area, no overlaps, at most two on phones) and moves the buttons. Lives inside the canvas for
 * the camera, renders its buttons into the page (outside the canvas, which is hidden from assistive tech).
 */
export function LabelLayer() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const v = useMemo(() => new THREE.Vector3(), []);
  const reduced = useMemo(() => reducedMotion(), []);

  useEffect(() => {
    const host = document.querySelector('main') ?? document.body;
    const div = document.createElement('div');
    div.className = reduced ? 'label-layer label-layer--reduced' : 'label-layer';
    host.appendChild(div);
    const root: Root = createRoot(div);
    root.render(<LabelOverlay />);
    return () => {
      // Unmount after the current render pass, as React requires for a root inside another tree.
      setTimeout(() => {
        root.unmount();
        div.remove();
      }, 0);
      labelSetStore.set([]);
    };
  }, [reduced]);

  useFrame(() => {
    const { width, height } = size;
    const opts = labelOptionsFor(width, coarsePointer());
    const area = safeAreaFor(width, height);
    candidates.length = 0;
    if (scrollStore.get().p >= SCENE.scroll.dropEnd) collectCandidates(camera, v, width, height, width < 640);
    const chosen = selectLabels(candidates, area, opts);
    keep.length = 0;
    for (const c of chosen) keep.push(c.id);
    keep.sort();
    if (!sameIds(keep, labelSetStore.get())) labelSetStore.set([...keep]);
    const placed = layoutSelected(chosen, area, opts);
    for (const [id, el] of labelEls) moveLabel(id, el, placed.find((l) => l.id === id));
  });

  return null;
}
