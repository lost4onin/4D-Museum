'use client';

import { ACHIEVEMENTS } from '@/lib/achievements/definitions';
import { EMPTY_STATE, unlockedCount } from '@/lib/achievements/reducer';
import { achievementsStore, openAchievements } from './achievementsStore';
import { useStoreValue } from './useStoreValue';

/** A small trophy that opens the achievements panel. `className` lets each header style it like its neighbours. */
export function TrophyButton({ className = 'hud__btn' }: Readonly<{ className?: string }>) {
  const state = useStoreValue(achievementsStore, EMPTY_STATE);
  const count = unlockedCount(state);
  return (
    <button
      type="button"
      className={className}
      aria-haspopup="dialog"
      aria-label={`Succès, ${count} sur ${ACHIEVEMENTS.length} obtenus`}
      title="Succès"
      onClick={openAchievements}
    >
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v4M8.5 20h7" />
      </svg>
      <span className="ach-count" aria-hidden="true">
        {count}
      </span>
    </button>
  );
}
