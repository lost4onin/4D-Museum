import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE = 'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

function focusables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE));
}

/** Moves focus to the other end of the dialog instead of leaving it. */
function wrapTab(root: HTMLElement, e: KeyboardEvent) {
  const items = focusables(root);
  if (items.length === 0) return;
  const first = items[0];
  const last = items.at(-1) ?? first;
  const active = document.activeElement;
  const outside = !root.contains(active);
  if (e.shiftKey && (active === first || outside)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (active === last || outside)) {
    e.preventDefault();
    first.focus();
  }
}

/** Where focus goes when the dialog had no trigger (opened by a link): the HUD's map button, else the main heading. */
export const FOCUS_HOME = ['[data-focus-home]', 'h1'];

/** Gives focus back to the element that had it, or to a sensible home when that was the page body or is gone. */
export function restoreFocus(before: HTMLElement | null, doc: Document = document) {
  if (before && before !== doc.body && before.isConnected) {
    before.focus();
    return;
  }
  const home = FOCUS_HOME.map((q) => doc.querySelector<HTMLElement>(q)).find(Boolean);
  if (!home) return;
  if (!home.matches('button, a, [tabindex]')) home.setAttribute('tabindex', '-1');
  home.focus({ preventScroll: true });
}

/**
 * Dialog focus handling: focus starts on the first focusable element, Tab and Shift+Tab stay inside, Escape closes,
 * and focus goes back to where it was when the dialog closes.
 */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, onClose: () => void) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    focusables(root)[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close.current();
      } else if (e.key === 'Tab') {
        wrapTab(root, e);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      restoreFocus(before);
    };
  }, [ref]);
}
