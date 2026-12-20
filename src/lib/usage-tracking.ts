import { recordAnalyticsEvent, type AnalyticsEventInput } from '@workspace/api-client-react';
import { journeyConsentKey, journeyFromUsage } from './journey-tracking';
import { isAnalyticsTest } from './journey-context';

// A fresh explicit opt-in is needed: the old notice excluded search text.
export const analyticsConsentKey = journeyConsentKey;
export type ShareChannel = 'app_whatsapp' | 'app_qr' | 'visited_whatsapp' | 'favorites_whatsapp' | 'tasted_whatsapp';

export function sendUsageEvent(event: AnalyticsEventInput, canonicalEntityId?: string) {
  try {
    if (localStorage.getItem(analyticsConsentKey) !== 'accepted') return;
  } catch {
    return;
  }
  journeyFromUsage(event, canonicalEntityId);
  if (isAnalyticsTest()) return; // Old aggregate rows have no test dimension: never contaminate them with known tests.
  // Keep navigation/sharing functional even when analytics cannot be delivered.
  void recordAnalyticsEvent(event, { keepalive: true }).catch(() => {});
}

export function trackShare(channel: ShareChannel) {
  sendUsageEvent({ metric: 'share', dimensionKey: channel });
}

/** Visible and recently interacted with; never counts background or idle time. */
export class ActiveUsageClock {
  private lastTick: number;
  private lastInteraction: number;
  private pending = 0;
  constructor(now: number) { this.lastTick = now; this.lastInteraction = now; }
  interact(now: number) { this.lastInteraction = now; }
  tick(now: number, visible: boolean) {
    const elapsed = Math.max(0, Math.min(now - this.lastTick, 30_000));
    const active = Math.max(0, Math.min(now, this.lastInteraction + 60_000) - this.lastTick);
    if (visible) this.pending += Math.min(elapsed, active);
    this.lastTick = now;
    const seconds = Math.min(30, Math.floor(this.pending / 1000));
    this.pending -= seconds * 1000;
    return seconds;
  }
}
