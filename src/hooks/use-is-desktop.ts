'use client';

import { useSyncExternalStore } from 'react';

/** Same threshold as the media queries in shell.css. */
export const desktopQuery = '(min-width: 1000px)';

const subscribe = (notify: () => void) => {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
};

export const useIsDesktop = () =>
  useSyncExternalStore(subscribe, () => window.matchMedia(desktopQuery).matches, () => false);
