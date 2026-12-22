import { act, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '@/lib/achievements/definitions';
import { EMPTY_STATE } from '@/lib/achievements/reducer';
import { achievementsStore, panelStore } from './achievementsStore';
import { AchievementsPanel } from './Panel';

afterEach(() => {
  panelStore.set(false);
  achievementsStore.set(EMPTY_STATE);
});

const hiddenCount = ACHIEVEMENTS.filter((a) => a.hidden).length;

describe('AchievementsPanel counts', () => {
  it('counts every achievement in the header and says the platinum bar is about the others', () => {
    achievementsStore.set({ ...EMPTY_STATE, unlocked: { plan: 1, mcp: 2 } });
    render(<AchievementsPanel />);
    act(() => panelStore.set(true));
    expect(screen.getByLabelText(`2 succès obtenus sur ${ACHIEVEMENTS.length}`)).toHaveTextContent(`2 / ${ACHIEVEMENTS.length}`);
    const bar = screen.getByRole('progressbar', { name: /Conservateur honoraire/ });
    expect(bar).toHaveAttribute('aria-valuemax', String(ACHIEVEMENTS.length - 1));
    expect(within(bar).getByText(`2 / ${ACHIEVEMENTS.length - 1} autres succès`)).toBeInTheDocument();
  });

  it('tells how many secrets are still hidden, and drops the line once all are found', () => {
    render(<AchievementsPanel />);
    act(() => panelStore.set(true));
    expect(screen.getByText(new RegExp(`${hiddenCount} secrets restent cachés`))).toBeInTheDocument();
    const found = Object.fromEntries(ACHIEVEMENTS.filter((a) => a.hidden).map((a) => [a.id, 1]));
    act(() => achievementsStore.set({ ...EMPTY_STATE, unlocked: found }));
    expect(screen.queryByText(/restent? cachés?/)).not.toBeInTheDocument();
  });

  it('keeps secret names masked but shows a riddle hint', () => {
    render(<AchievementsPanel />);
    act(() => panelStore.set(true));
    expect(screen.getAllByText('???')).toHaveLength(hiddenCount);
    expect(screen.getByText(/Saluez l’astre du jour/)).toBeInTheDocument();
  });
});
