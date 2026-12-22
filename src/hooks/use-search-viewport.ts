'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';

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

/** Distance (px) to keep between the bottom of the search dock and the first result. */
export const searchDockGap = 10;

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
      host.style.setProperty('--search-viewport-top', `${insets.top}px`);
      host.style.setProperty('--search-safe-top', `${insets.safeTop}px`);
    };
    const guidance = hero?.querySelector<HTMLElement>('.search-guidance') ?? null;
    const updateHeight = () => {
      if (!hero || !host) return;
      host.style.setProperty('--search-dock-height', `${hero.getBoundingClientRect().height}px`);
      // Real height of the guidance line, so it collapses in step with the dock
      // instead of waiting for an oversized max-height to shrink first.
      if (guidance && !compact) host.style.setProperty('--search-guidance-height', `${guidance.scrollHeight}px`);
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

  // Desktop centres the idle search vertically (margin: auto), which CSS cannot
  // animate: the dock would jump to the top in one frame. Slide it from where
  // it was instead, with the same duration and curve used on mobile.
  const lastTopRef = useRef<number | null>(null);
  const panelTop = () => heroRef.current?.querySelector('.search-panel')?.getBoundingClientRect().top ?? null;
  useEffect(() => {
    // Where the panel is on screen now (mid-slide included), for the next switch.
    lastTopRef.current = panelTop();
  });
  useLayoutEffect(() => {
    const hero = heroRef.current;
    const before = lastTopRef.current;
    if (!hero || before === null) return;
    const mobile = window.matchMedia('(max-width: 680px)').matches;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const now = panelTop();
    if (now === null) return;
    const delta = before - now;
    if (mobile || reduce || Math.abs(delta) < 1 || typeof hero.animate !== 'function') return;
    const animation = hero.animate(
      [{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0)' }],
      { duration: 320, easing: 'cubic-bezier(.22, 1, .36, 1)' },
    );
    return () => animation.cancel();
  }, [compact]);

  // Entering the compact search (from the empty page) or getting new results:
  // start from the top, so the first card sits right below the dock. Safari
  // scrolls the page while opening the keyboard and the dock shrinks over
  // ~320ms, so check again once both have settled.
  useLayoutEffect(() => {
    if (!compact) return;
    const toTop = () => { if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'auto' }); };
    toTop();
    const timer = window.setTimeout(toTop, 360);
    return () => window.clearTimeout(timer);
  }, [compact, resultsKey]);

  return heroRef;
}
