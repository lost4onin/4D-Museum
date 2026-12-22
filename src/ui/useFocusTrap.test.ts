import { afterEach, describe, expect, it } from 'vitest';
import { restoreFocus } from './useFocusTrap';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('restoreFocus', () => {
  it('gives focus back to the trigger when there is one', () => {
    document.body.innerHTML = '<button id="a">a</button><button data-focus-home id="home">home</button>';
    restoreFocus(document.getElementById('a'));
    expect(document.activeElement?.id).toBe('a');
  });

  it('falls back to the map button when the dialog was opened by a link (no trigger, or the body)', () => {
    document.body.innerHTML = '<h1>Titre</h1><button data-focus-home id="home">home</button>';
    restoreFocus(null);
    expect(document.activeElement?.id).toBe('home');
    (document.activeElement as HTMLElement).blur();
    restoreFocus(document.body);
    expect(document.activeElement?.id).toBe('home');
  });

  it('uses the main heading when there is no map button, and never leaves focus on the body', () => {
    document.body.innerHTML = '<h1 id="h">Titre</h1>';
    restoreFocus(null);
    expect(document.activeElement?.id).toBe('h');
  });
});
