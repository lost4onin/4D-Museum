'use client';

import dynamic from 'next/dynamic';
import { useEffect, useSyncExternalStore } from 'react';
import { SCENE } from '@/lib/scene/config';
import { viewportScene } from '@/lib/scene/projection';
import { progressFromScroll } from '@/lib/scroll/scroll';
import { hasWebGL } from '@/lib/webgl';
import { scrollStore, viewportStore } from './stores';

const Scene = dynamic(() => import('@/museum/Scene'), { ssr: false });

let webglCache: boolean | null = null;
const noopSubscribe = () => () => {};
const webglSnapshot = () => (webglCache ??= hasWebGL(document));
const webglServerSnapshot = () => null;

function syncScroll() {
  const el = document.documentElement;
  scrollStore.set({ p: progressFromScroll(window.scrollY, el.scrollHeight, window.innerHeight) });
}

function syncViewport() {
  viewportStore.set(viewportScene(window.innerWidth, window.innerHeight));
}

/** `?p=0.3` opens the museum at that scroll progress (handy for demos and screenshots). */
function jumpToRequestedProgress() {
  const p = Number(new URLSearchParams(window.location.search).get('p'));
  if (!Number.isFinite(p) || p <= 0) return;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  window.scrollTo({ top: Math.min(1, p) * max, behavior: 'auto' });
}

function NoWebGL() {
  return (
    <div className="no-webgl" role="status">
      <p>Votre navigateur n’affiche pas la 3D.</p>
      <a href="/visite">Ouvrir la visite accessible</a>
    </div>
  );
}

export default function MuseumPage() {
  const webgl = useSyncExternalStore(noopSubscribe, webglSnapshot, webglServerSnapshot);

  useEffect(() => {
    syncViewport();
    jumpToRequestedProgress();
    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    window.addEventListener('resize', syncViewport);
    window.addEventListener('resize', syncScroll);
    return () => {
      window.removeEventListener('scroll', syncScroll);
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('resize', syncScroll);
    };
  }, []);

  return (
    <main className="museum">
      <div className="museum-scroll" style={{ height: `${SCENE.scroll.lengthVh}vh` }} />
      {webgl === false && <NoWebGL />}
      {webgl && (
        <div className="museum-canvas" aria-hidden="true">
          <Scene />
        </div>
      )}
    </main>
  );
}
