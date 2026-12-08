'use client';

import { useEffect, type RefObject } from 'react';

/**
 * Keyboard support for a dropdown menu (WAI-ARIA menu button pattern, Candidate redesign 2026-12-06):
 * when the menu opens, focus goes to its first [role=menuitem]; ArrowDown / ArrowUp move (wrapping), Home / End jump,
 * Escape closes and gives focus back to the button, Tab closes. `container` wraps both the button and the menu.
 */
export function useMenuKeys(container: RefObject<HTMLElement>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const root = container.current;
    if (!root) return;
    const items = () => Array.from(root.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])'));
    const trigger = root.querySelector<HTMLElement>('[aria-haspopup], [aria-expanded]');
    // Focus the first item after the menu has rendered (opened from the keyboard or by click).
    const t = window.setTimeout(() => items()[0]?.focus({ preventScroll: true }), 0);
    function onKey(e: KeyboardEvent) {
      const list = items();
      if (!list.length) return;
      const i = list.indexOf(document.activeElement as HTMLElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); list[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); list[list.length - 1].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); trigger?.focus(); }
      else if (e.key === 'Tab') close();
    }
    root.addEventListener('keydown', onKey);
    return () => { window.clearTimeout(t); root.removeEventListener('keydown', onKey); };
  }, [container, open, close]);
}
