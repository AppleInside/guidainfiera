'use client';

import { useCallback, useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { parseRoute } from '@/lib/app-route';

const currentUrl = () => `${window.location.pathname}${window.location.search}`;
let closing = false;

export function useAppRoute() {
  const pathname = usePathname() ?? '/';
  const search = useSearchParams()?.toString() ?? '';
  const router = useRouter();
  const route = useMemo(() => parseRoute(pathname, search), [pathname, search]);

  /** Opens a screen with a new history entry that remembers where it was opened from. */
  const open = useCallback((url: string, options?: { replace?: boolean }) => {
    const from = currentUrl();
    if (from === url) return;
    if (new URL(url, window.location.href).pathname !== window.location.pathname) {
      if (options?.replace) router.replace(url); else router.push(url);
      return;
    }
    // Same page: the native history API keeps the page mounted (supported by the Next.js router).
    if (options?.replace) window.history.replaceState({ openedFrom: window.history.state?.openedFrom }, '', url);
    else window.history.pushState({ openedFrom: from }, '', url);
  }, [router]);

  /** Same as the Back button when the screen was opened from `url`; otherwise goes there. */
  const close = useCallback((url: string, options: { replace: boolean } = { replace: true }) => {
    if (closing) return;
    if (window.history.state?.openedFrom === url) {
      closing = true;
      window.addEventListener('popstate', () => { closing = false; }, { once: true });
      window.history.back();
    } else open(url, options);
  }, [open]);

  return { ...route, open, close };
}
