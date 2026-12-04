import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Onboarding, ONBOARDED_KEY, useOnboarding } from './Onboarding';
import { scrollStore } from './stores';

afterEach(() => {
  scrollStore.set({ p: 0 });
  window.localStorage.clear();
});

describe('useOnboarding', () => {
  it('opens once the landing has dropped, and never again once closed', () => {
    const { result, unmount } = renderHook(() => useOnboarding(false));
    expect(result.current[0]).toBe(false);
    act(() => scrollStore.set({ p: 0.2 }));
    expect(result.current[0]).toBe(true);
    act(() => result.current[1]());
    expect(result.current[0]).toBe(false);
    expect(window.localStorage.getItem(ONBOARDED_KEY)).toBe('1');
    unmount();
    const again = renderHook(() => useOnboarding(false));
    expect(again.result.current[0]).toBe(false);
  });

  it('waits while another dialog is open', () => {
    scrollStore.set({ p: 0.5 });
    const { result } = renderHook(() => useOnboarding(true));
    expect(result.current[0]).toBe(false);
  });
});

describe('Onboarding', () => {
  it('shows the three gestures with the Brandak illustrations', () => {
    render(<Onboarding onClose={() => {}} />);
    expect(screen.getByRole('dialog', { name: 'Comment visiter' })).toHaveAttribute('aria-modal', 'true');
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Défilez pour avancer',
      'Cliquez sur une œuvre',
      'L’œuvre vient à vous',
    ]);
    const srcs = Array.from(document.querySelectorAll('img')).map((i) => i.getAttribute('src'));
    expect(srcs).toEqual(['/brandak/onboarding-map.svg', '/brandak/onboarding-tap.svg', '/brandak/onboarding-hint.svg']);
  });

  it('closes with the main button, the × and Escape', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<Onboarding onClose={onClose} />);
    await user.click(screen.getByRole('button', { name: 'Commencer la visite' }));
    await user.click(screen.getByRole('button', { name: 'Fermer' }));
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});
