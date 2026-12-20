import type { JourneyEvent } from "@workspace/db";

/** Last complete observation per browser, not sum(adds)-sum(removes), and not an inferred baseline. */
export function currentStates(events: JourneyEvent[], asOf = new Date()) {
  const latest = new Map<string, JourneyEvent>();
  for (const event of events) {
    if (event.kind !== "state_snapshot" || !event.state || event.createdAt > asOf) continue;
    const previous = latest.get(event.browserId);
    if (!previous || event.createdAt > previous.createdAt ||
      (event.createdAt.getTime() === previous.createdAt.getTime() && event.eventId > previous.eventId)) latest.set(event.browserId, event);
  }
  return [...latest.values()];
}
