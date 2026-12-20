export const introGuideStorageKey = 'fivi-intro-guide-seen-v1';
type IntroStorage = Pick<Storage, 'getItem' | 'setItem'>;
let seenThisSession = false;

export function hasSeenIntroGuide(storage?: IntroStorage): boolean {
  if (seenThisSession) return true;
  if (storage) {
    try { return storage.getItem(introGuideStorageKey) === 'yes'; } catch { return false; }
  }
  for (const kind of ['localStorage', 'sessionStorage'] as const) {
    try {
      if (window[kind].getItem(introGuideStorageKey) === 'yes') return true;
    } catch {
      // Try the next storage when browser privacy settings block this one.
    }
  }
  return false;
}

export function markIntroGuideSeen(storage?: IntroStorage): void {
  seenThisSession = true;
  if (storage) {
    try { storage.setItem(introGuideStorageKey, 'yes'); } catch { /* Session fallback above. */ }
    return;
  }
  for (const kind of ['localStorage', 'sessionStorage'] as const) {
    try {
      window[kind].setItem(introGuideStorageKey, 'yes');
      return;
    } catch {
      // The in-memory flag also prevents repeat prompts in this app session.
    }
  }
}
