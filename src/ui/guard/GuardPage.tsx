'use client';

import { useCallback, useEffect, useId } from 'react';
import { useRouter } from 'next/navigation';
import { createPass, type VisitorPass } from '@/modules/guard/pass';
import { useStore } from '../stores';
import { GuardGame } from './GuardGame';
import { loadPass, passStore, savePass } from './passStore';
import { PassCard } from './VisitorPass';

/** The guard as a normal page, for the accessible visit: same game, no dialog, no 3D. */
export function GuardPage() {
  const router = useRouter();
  const titleId = useId();
  const pass = useStore(passStore);
  useEffect(loadPass, []);

  const leave = useCallback(() => router.push('/visite'), [router]);
  const skip = useCallback(() => {
    if (!passStore.get()) savePass(createPass('none', null));
    router.push('/visite');
  }, [router]);
  const keepPass = useCallback((p: VisitorPass) => savePass(p), []);

  return (
    <div className="guard-page">
      <section className="guard-page__game glass" aria-labelledby={titleId}>
        <GuardGame titleId={titleId} onQuit={leave} onSkip={skip} onPass={keepPass} onEnter={leave} />
      </section>
      {pass && (
        <aside className="guard-page__pass" aria-label="Votre pass actuel">
          <h2 className="label">VOTRE PASS ACTUEL</h2>
          <PassCard pass={pass} />
        </aside>
      )}
    </div>
  );
}
