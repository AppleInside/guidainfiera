export const feedbackStorageKey = 'fivi-feedback-answered-v1';

type FeedbackStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

let answeredThisSession = false;

export function hasSubmittedFeedback(storage?: FeedbackStorage): boolean {
  if (answeredThisSession) return true;
  try {
    return (storage ?? window.localStorage).getItem(feedbackStorageKey) === 'true';
  } catch {
    return false;
  }
}

export function markFeedbackSubmitted(storage?: FeedbackStorage): void {
  answeredThisSession = true;
  try {
    (storage ?? window.localStorage).setItem(feedbackStorageKey, 'true');
  } catch {
    // Keep the card dismissed for this session even when storage is blocked.
  }
}

/** DEBUG: forget the answer so the "Ti è stata utile?" panel shows again. */
export function resetFeedbackSubmitted(): void {
  answeredThisSession = false;
  try {
    window.localStorage.removeItem(feedbackStorageKey);
  } catch {
    // Storage blocked: the session flag is enough.
  }
}
