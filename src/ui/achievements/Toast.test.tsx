import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emit } from '@/lib/events';
import { closeDialog, openDialog } from '../flow/dialogs';
import { ENDING_DELAY_MS } from '../ending/ending';
import { scrollStore } from '../stores';
import { achievementsStore, panelStore } from './achievementsStore';
import { AchievementsPanel } from './Panel';
import { TOAST_EXIT_MS, TOAST_MS, ToastHost } from './Toast';
import { TrophyButton } from './TrophyButton';
import { EMPTY_STATE } from '@/lib/achievements/reducer';

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => {
  vi.useRealTimers();
  panelStore.set(false);
  achievementsStore.set(EMPTY_STATE);
});

describe('ToastHost', () => {
  it('shows one toast at a time, queues the rest, and never takes focus', () => {
    render(<ToastHost />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    act(() => {
      emit({ type: 'achievement.unlocked', id: 'plan' });
      emit({ type: 'achievement.unlocked', id: 'mcp' });
    });
    expect(screen.getByText('Le plan, enfin')).toBeInTheDocument();
    expect(screen.queryByText('Parler aux machines')).not.toBeInTheDocument();
    expect(document.body).toHaveFocus();
    act(() => void vi.advanceTimersByTime(TOAST_MS + 10));
    act(() => void vi.advanceTimersByTime(TOAST_EXIT_MS + 10));
    expect(screen.getByText('Parler aux machines')).toBeInTheDocument();
  });

  it('waits, timer paused, while a dialog is open, then runs its course', () => {
    render(<ToastHost />);
    act(() => openDialog('cartel'));
    act(() => emit({ type: 'achievement.unlocked', id: 'plan' }));
    expect(screen.getByTestId('ach-toasts')).toHaveAttribute('data-paused', 'true');
    act(() => void vi.advanceTimersByTime(TOAST_MS * 2));
    expect(screen.getByText('Le plan, enfin')).toBeInTheDocument();
    act(() => closeDialog('cartel'));
    expect(screen.getByTestId('ach-toasts')).not.toHaveAttribute('data-paused');
    act(() => void vi.advanceTimersByTime(TOAST_MS + 10));
    act(() => void vi.advanceTimersByTime(TOAST_EXIT_MS + 10));
    expect(screen.queryByText('Le plan, enfin')).not.toBeInTheDocument();
  });

  it('holds toasts for a few seconds after arriving at the final item, so the finale is seen first', () => {
    scrollStore.set({ p: 0.5 });
    render(<ToastHost />);
    act(() => scrollStore.set({ p: 1 }));
    act(() => emit({ type: 'achievement.unlocked', id: 'plan' }));
    expect(screen.queryByText('Le plan, enfin')).not.toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(ENDING_DELAY_MS + 300));
    expect(screen.getByText('Le plan, enfin')).toBeInTheDocument();
    act(() => scrollStore.set({ p: 0.2 }));
  });

  it('stays away while the closing card is open', () => {
    render(<ToastHost />);
    act(() => openDialog('ending'));
    act(() => emit({ type: 'achievement.unlocked', id: 'plan' }));
    expect(screen.queryByText('Le plan, enfin')).not.toBeInTheDocument();
    act(() => closeDialog('ending'));
    expect(screen.getByText('Le plan, enfin')).toBeInTheDocument();
  });

  it('is not a tab stop: no button or link inside the live region', () => {
    render(<ToastHost />);
    act(() => emit({ type: 'achievement.unlocked', id: 'plan' }));
    expect(screen.getByRole('status').querySelector('button, a, [tabindex]')).toBeNull();
  });

  it('opens the panel when clicked', async () => {
    render(<ToastHost />);
    act(() => emit({ type: 'achievement.unlocked', id: 'plan' }));
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByText('Le plan, enfin'));
    expect(panelStore.get()).toBe(true);
    expect(screen.queryByText('Le plan, enfin')).not.toBeInTheDocument();
  });
});

describe('panel and trophy', () => {
  it('lists earned then locked, hides secret names, shows progress, and closes with Escape', async () => {
    achievementsStore.set({ v: 1, unlocked: { plan: Date.UTC(2026, 11, 8, 10) }, sets: { 'lecteur-integral': ['a', 'b'] }, steps: {} });
    render(
      <>
        <TrophyButton />
        <AchievementsPanel />
      </>,
    );
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(screen.getByRole('button', { name: /^Succès, 1 sur/ }));
    expect(screen.getByRole('dialog', { name: 'Succès' })).toBeInTheDocument();
    expect(screen.getByText('Le plan, enfin')).toBeInTheDocument();
    expect(screen.getAllByText('???').length).toBeGreaterThan(0);
    expect(screen.queryByText('Veilleur de nuit')).not.toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: /Lecteur intégral/ })).toHaveAttribute('aria-valuenow', '2');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
