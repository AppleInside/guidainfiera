'use client';

import { useLayoutEffect, useRef } from 'react';

export function searchViewportInsets(
  offsetTop: number,
  safeTop: number,
  previousSafeTop: number,
  compact: boolean,
) {
  return {
    top: compact ? Math.max(0, offsetTop) : 0,
    safeTop: compact ? Math.max(safeTop, previousSafeTop) : Math.max(0, safeTop),
  };
}

/**
 * Safari can pan the visual viewport independently of the layout viewport
 * when showing its keyboard. A sticky top:0 alone can then be hidden.
 * Keep the search dock aligned with the visible viewport and retain the
 * pre-keyboard safe area (Safari can report a smaller inset during focus).
 */
export function useSearchViewport(compact: boolean) {
  const heroRef = useRef<HTMLElement | null>(null);
  const safeTopRef = useRef(0);

  useLayoutEffect(() => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top, 0px)';
    document.body.appendChild(probe);
    const viewport = window.visualViewport;
    let frame = 0;

    const update = () => {
      const hero = heroRef.current;
      if (!hero) return;
      const mobile = window.matchMedia('(max-width: 680px)').matches;
      const currentSafe = Number.parseFloat(getComputedStyle(probe).paddingTop) || 0;
      const insets = searchViewportInsets(
        mobile ? viewport?.offsetTop ?? 0 : 0,
        currentSafe,
        safeTopRef.current,
        compact && mobile,
      );
      safeTopRef.current = insets.safeTop;
      // Direct style updates avoid re-rendering the catalog on viewport scroll.
      hero.style.setProperty('--search-viewport-top', `${insets.top}px`);
      hero.style.setProperty('--search-safe-top', `${insets.safeTop}px`);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
    viewport?.addEventListener('resize', schedule, { passive: true });
    viewport?.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener('resize', schedule);
      viewport?.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      probe.remove();
    };
  }, [compact]);

  return heroRef;
}
