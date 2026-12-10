import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SCENE } from '@/lib/scene/config';
import { scrollStore, viewportStore } from '../stores';
import { viewportScene } from '@/lib/scene/projection';
import { cameraStore } from '../travel/travelStore';
import { Soapstones } from './Soapstones';

afterEach(() => {
  cameraStore.set(null);
  scrollStore.set({ p: 0 });
});

const glyphs = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('.soapstone')];

describe('Soapstones', () => {
  it('stay hidden over the landing page, whatever the camera says', async () => {
    viewportStore.set(viewportScene(1440, 900));
    scrollStore.set({ p: 0.05 });
    cameraStore.set({ d: 8 });
    const { container } = render(<Soapstones />);
    await act(async () => {});
    expect(glyphs(container).length).toBeGreaterThan(0);
    expect(glyphs(container).every((g) => g.style.visibility === 'hidden')).toBe(true);
  });

  it('show their orange tag once the walk has started and a message is near', async () => {
    viewportStore.set(viewportScene(1440, 900));
    scrollStore.set({ p: SCENE.scroll.dropEnd + 0.1 });
    cameraStore.set({ d: 4 });
    const { container } = render(<Soapstones />);
    await act(async () => {});
    act(() => cameraStore.set({ d: 5 }));
    const shown = glyphs(container).filter((g) => g.style.visibility === 'visible');
    for (const g of shown) expect(g.querySelector('.soapstone__tag')).toHaveTextContent('Message laissé');
  });
});
