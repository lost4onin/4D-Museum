'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { startAchievements } from '@/lib/achievements/engine';
import { emit, on } from '@/lib/events';
import { SCENE } from '@/lib/scene/config';
import { scrollStore } from '../stores';
import { achievementsStore } from './achievementsStore';
import { startHostSignals } from './hostSignals';
import { AchievementsPanel } from './Panel';
import { ToastHost } from './Toast';

/**
 * Mount once in the root layout. It starts the achievements engine, reports page views on the event bus (so /visite, /mcp
 * and the 404 count too), derives the facts nobody emits yet (crossing the entrance, the end of the road, keyboard use,
 * idling at the entrance), and renders the toasts and the panel. It renders no page content.
 */
export function AchievementsRoot() {
  const pathname = usePathname();

  useEffect(() => {
    const engine = startAchievements();
    achievementsStore.set(engine.state.get());
    const off = engine.state.subscribe(() => achievementsStore.set(engine.state.get()));
    const signals = startHostSignals({ feed: engine.feed, progress: () => scrollStore.get().p, subscribeScroll: scrollStore.subscribe, scene: SCENE,
      onHome: () => window.location.pathname === '/',
      subscribeWalked: (listener) => on('museum.walked', ({ year }) => listener(year)),
    });
    return () => {
      signals();
      off();
      engine.stop();
    };
  }, []);

  useEffect(() => {
    if (pathname) emit({ type: 'page.viewed', path: pathname });
  }, [pathname]);

  return (
    <>
      <ToastHost />
      <AchievementsPanel />
    </>
  );
}
