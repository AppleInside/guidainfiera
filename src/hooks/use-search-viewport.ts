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
 *
 * The dock height and the viewport offset are exposed as CSS variables on the
 * app shell, so results can keep a constant gap below the dock and cards
 * scrolled into view never end up underneath it.
 */
export function useSearchViewport(compact: boolean, resultsKey: string) {
  const heroRef = useRef<HTMLElement | null>(null);
  const safeTopRef = useRef(0);

  useLayoutEffect(() => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top, 0px)';
    document.body.appendChild(probe);
    const viewport = window.visualViewport;
    const hero = heroRef.current;
    const host = (hero?.closest('.app-shell') as HTMLElement | null) ?? hero;
    let frame = 0;

    const update = () => {
      if (!hero || !host) return;
      const mobile = window.matchMedia('(max-width: 999px)').matches;
      const currentSafe = Number.parseFloat(getComputedStyle(probe).paddingTop) || 0;
      const insets = searchViewportInsets(
        mobile ? viewport?.offsetTop ?? 0 : 0,
        currentSafe,
        safeTopRef.current,
        compact && mobile,
      );
      safeTopRef.current = insets.safeTop;
      // Direct style updates avoid re-rendering the catalog on viewport scroll.
      host.style.setProperty('--search-viewport-top', `${insets.top}px`);
      host.style.setProperty('--search-safe-top', `${insets.safeTop}px`);
    };
    const updateHeight = () => {
      if (!hero || !host) return;
      host.style.setProperty('--search-dock-height', `${hero.getBoundingClientRect().height}px`);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
    updateHeight();
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateHeight);
    if (hero) resize?.observe(hero);
    viewport?.addEventListener('resize', schedule, { passive: true });
    viewport?.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      resize?.disconnect();
      viewport?.removeEventListener('resize', schedule);
      viewport?.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      probe.remove();
    };
  }, [compact]);

  // New search: start from the top, so the first stand sits right below the dock. Safari scrolls
  // the page while opening the keyboard, so check again once it has settled. Coming back to the
  // same results is not a new search: the reading position is restored by the caller.
  const lastResultsKey = useRef(resultsKey);
  useLayoutEffect(() => {
    if (!compact || lastResultsKey.current === resultsKey) return;
    lastResultsKey.current = resultsKey;
    const toTop = () => { if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'auto' }); };
    toTop();
    const timer = window.setTimeout(toTop, 360);
    return () => window.clearTimeout(timer);
  }, [compact, resultsKey]);

  return heroRef;
}
