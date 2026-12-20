import type { AnalyticsEventInput } from '@workspace/api-client-react';

export const exposureDurationMs = 1000;
export const exposureRatio = 0.5;

/** Local exposure deduplication only. The consent-gated transport adds edition/session context. */
export class ExposureWindow {
  private since = new Map<string, number>();
  constructor(private readonly seen: Set<string>) {}
  sample(key: string, eligible: boolean, now: number): boolean {
    if (!eligible) { this.since.delete(key); return false; }
    if (this.seen.has(key)) return false;
    const start = this.since.get(key);
    if (start === undefined) { this.since.set(key, now); return false; }
    if (now - start < exposureDurationMs) return false;
    this.since.delete(key);
    this.seen.add(key);
    return true;
  }
  reset() { this.since.clear(); }
}

type Rect = { left: number; top: number; right: number; bottom: number; width: number; height: number };
export function visibleExposureArea(rect: Rect, viewport: Rect) {
  const left = Math.max(rect.left, viewport.left), right = Math.min(rect.right, viewport.right);
  const top = Math.max(rect.top, viewport.top), bottom = Math.min(rect.bottom, viewport.bottom);
  const area = Math.max(0, right - left) * Math.max(0, bottom - top);
  return { ratio: rect.width > 0 && rect.height > 0 ? area / (rect.width * rect.height) : 0,
    x: (left + right) / 2, y: (top + bottom) / 2 };
}

/** Observe only real result content; collapsed wines have no observed DOM nodes. */
export function observeResultExposures(
  root: HTMLElement, scope: string, seen: Set<string>, send: (event: AnalyticsEventInput) => void,
) {
  if (typeof IntersectionObserver === 'undefined') return () => {};
  const clock = new ExposureWindow(seen);
  const observed = new Set<HTMLElement>();
  const candidates = new Set<HTMLElement>();
  const selector = '[data-exposure-kind]';
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const node = entry.target as HTMLElement;
      if (entry.isIntersecting && entry.intersectionRatio >= exposureRatio) candidates.add(node);
      else {
        candidates.delete(node);
        clock.sample(key(node), false, performance.now());
      }
    }
  }, { threshold: [0, exposureRatio, 1] });
  const key = (node: HTMLElement) => JSON.stringify([scope, node.dataset.exposureKind, node.dataset.exposureId]);
  const sync = () => {
    for (const node of observed) {
      if (!root.contains(node)) {
        observer.unobserve(node);
        observed.delete(node); candidates.delete(node);
        clock.sample(key(node), false, performance.now());
      }
    }
    root.querySelectorAll<HTMLElement>(selector).forEach((node) => {
      if (!observed.has(node)) { observed.add(node); observer.observe(node); }
    });
  };
  const refreshViewport = () => {
    clock.reset(); candidates.clear();
    observer.disconnect();
    if (document.visibilityState === 'visible') observed.forEach((node) => observer.observe(node));
  };
  sync();
  const mutations = new MutationObserver(sync);
  mutations.observe(root, { childList: true, subtree: true });
  const timer = window.setInterval(() => {
    if (document.visibilityState !== 'visible') { clock.reset(); return; }
    // Geometric intersection alone does not detect a dialog over the results.
    const dialog = document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]');
    const vv = window.visualViewport;
    const viewport = { left: vv?.offsetLeft ?? 0, top: vv?.offsetTop ?? 0,
      width: vv?.width ?? window.innerWidth, height: vv?.height ?? window.innerHeight };
    const bounds = { ...viewport, right: viewport.left + viewport.width, bottom: viewport.top + viewport.height };
    for (const node of candidates) {
      const area = visibleExposureArea(node.getBoundingClientRect(), bounds);
      const front = document.elementFromPoint(area.x, area.y);
      const eligible = !dialog && root.contains(node) && area.ratio >= exposureRatio
        && front !== null && node.contains(front);
      if (!clock.sample(key(node), eligible, performance.now())) continue;
      const metric = node.dataset.exposureKind === 'producer' ? 'producer_exposure' : 'wine_exposure';
      const dimensionKey = node.dataset.exposureId;
      const label = node.dataset.exposureLabel;
      const position = Number(node.dataset.exposurePosition);
      if (!Number.isInteger(position) || position < 1) continue;
      if (dimensionKey && label) send({
        metric, dimensionKey, label: label.slice(0, 120), origin: 'search',
        resultPosition: position,
        visibleRatio: Math.min(1, area.ratio), visibleMs: exposureDurationMs,
      });
    }
  }, 100);
  document.addEventListener('visibilitychange', refreshViewport);
  window.visualViewport?.addEventListener('resize', refreshViewport);
  window.visualViewport?.addEventListener('scroll', refreshViewport);
  return () => {
    window.clearInterval(timer); clock.reset();
    observer.disconnect(); mutations.disconnect();
    document.removeEventListener('visibilitychange', refreshViewport);
    window.visualViewport?.removeEventListener('resize', refreshViewport);
    window.visualViewport?.removeEventListener('scroll', refreshViewport);
  };
}
