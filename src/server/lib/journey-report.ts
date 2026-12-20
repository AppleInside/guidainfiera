import type { JourneyEvent } from "@workspace/db";
import type { JourneyReport } from "@workspace/api-zod";
import { allWines, entityId, normalize, producerById, wineById, wineAttributes, winesByProducer } from "./journey-catalog";

export const fairStart = new Date("2026-11-21T09:00:00+01:00");
export const fairEnd = new Date("2026-11-23T21:00:00+01:00");
export function phase(date: Date) {
  return date < fairStart ? "Prima della fiera" : date > fairEnd ? "Dopo la fiera" : "Durante la fiera";
}
const romeSlot = (date: Date) => {
  const parts = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:00`;
};
const attributes = new Map(allWines.map(w => [w, wineAttributes(w)]));
const attributeIndex = [...new Set(allWines.flatMap(w => attributes.get(w)!.map(pair => JSON.stringify(pair))))].map(pair => JSON.parse(pair) as [string, string]);
export function buildJourneyReport(input: JourneyEvent[], now = new Date()): JourneyReport {
  const events = [...input].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.eventId.localeCompare(b.eventId));
  const browsers = new Set(events.map(e => e.browserId));
  const measures = new Map<string, { group: string; label: string; value: number; users: Set<string> }>();
  const queryAttributes = new Map<string, [string, string][]>();
  function measure(group: string, label: string, e: JourneyEvent, value = 1) {
    const key = JSON.stringify([group, label]);
    const row = measures.get(key) ?? { group, label, value: 0, users: new Set<string>() };
    row.value += value; row.users.add(e.browserId); measures.set(key, row);
  }
  // Each search or action contributes once per distinct attribute, not once per catalogue row.
  function interest(wines: typeof allWines, scope: string, e: JourneyEvent, explicit = false) {
    const unique = new Set<string>();
    if (explicit) {
      const query = normalize(e.query!);
      let matches = queryAttributes.get(query);
      if (!matches) {
        matches = attributeIndex.filter(([, label]) => normalize(label).includes(query) || (label.length >= 3 && query.includes(normalize(label))));
        queryAttributes.set(query, matches);
      }
      matches.forEach(pair => unique.add(JSON.stringify(pair)));
    } else for (const wine of wines) for (const pair of attributes.get(wine) ?? []) {
      unique.add(JSON.stringify(pair));
    }
    for (const key of unique) {
      const [facet, label] = JSON.parse(key);
      measure(`interest_${facet}`, `${label} · ${scope}`, e);
    }
  }
  type Pair = { exposed: boolean; opened: boolean; favorited: boolean; visited: boolean; stage: number; saved: boolean };
  const pairs = new Map<string, Pair>();
  const favoritePairs = new Set<string>(), convertedPairs = new Set<string>();
  const exhibitorUsers = new Map<string, Map<string, Pair>>();
  const affinity = new Map<string, Set<string>>();
  const areaSeen = new Set<string>();
  const searches = events.filter(e => e.kind === "search" && e.searchConfirmation);
  const opensByQuery = new Map<string, JourneyEvent[]>();
  for (const e of events) if (e.kind === "producer_open" && e.queryId) {
    const key = `${e.browserId}:${e.sessionId}:${e.queryId}`;
    const rows = opensByQuery.get(key) ?? []; rows.push(e); opensByQuery.set(key, rows);
  }
  const latestProfile = new Map<string, JourneyEvent>();
  const latestExperience = new Map<string, JourneyEvent>();
  for (const e of events) {
    if (e.kind === "active_seconds" || e.kind === "state_snapshot") continue;
    measure("phase", phase(e.createdAt), e);
    measure("time_slot", romeSlot(e.createdAt), e);
    if (e.kind === "app_open") measure("acquisition", e.source ?? "direct_or_unknown", e);
    if (e.kind === "profile") {
      const previous = latestProfile.get(e.browserId);
      latestProfile.set(e.browserId, { ...e, role: e.role ?? previous?.role ?? null, attendance: e.attendance ?? previous?.attendance ?? null });
    }
    if (e.kind === "experience") latestExperience.set(`${e.browserId}:${e.feedbackCategory}`, e);
    if (e.kind === "search" && e.query && e.searchConfirmation) interest(allWines, "ricerca esplicita dell’attributo", e, true);
    const wine = e.entityId ? wineById.get(e.entityId) : undefined;
    const producerEntity = wine ? entityId(normalize(wine.producer)) : e.entityId;
    const producer = producerEntity ? producerById.get(producerEntity) : undefined;
    if (e.kind === "wine_tasted" && e.action === "added" && wine) interest([wine], "vino assaggiato", e);
    if (e.kind === "producer_favorite" && e.action === "added" && producerEntity)
      interest(winesByProducer.get(producerEntity) ?? [], "catalogo del vignaiolo salvato, non scelta del vino", e);
    if (e.createdAt > fairEnd && ["website_click", "favorite_reopen", "contact_interest"].includes(e.kind)) {
      measure("post_fair", `${e.kind} · ${producer?.name ?? "vignaiolo"}`, e);
    }
    if (!producer || !producerEntity) continue;
    const key = `${e.browserId}:${producerEntity}`;
    const pair = pairs.get(key) ?? { exposed: false, opened: false, favorited: false, visited: false, stage: 0, saved: false };
    if (e.kind === "producer_exposure") { pair.exposed = true; if (pair.stage === 0) pair.stage = 1; }
    if (e.kind === "producer_open") { pair.opened = true; if (pair.stage === 1) pair.stage = 2; }
    if (e.kind === "producer_favorite") {
      pair.saved = e.action === "added";
      if (e.action === "added") {
        pair.favorited = true; favoritePairs.add(key);
        if (pair.stage === 2) pair.stage = 3;
      }
    }
    if (e.kind === "producer_visited" && e.action === "added") {
      pair.visited = true;
      if (pair.saved) convertedPairs.add(key);
      if (pair.stage === 3 && pair.saved) pair.stage = 4;
      if (!areaSeen.has(key)) {
        measure("area", `Padiglione ${producer.pavilion} · corsia ${producer.aisle}`, e);
        areaSeen.add(key);
      }
    }
    if (["producer_favorite", "producer_visited"].includes(e.kind) && e.action === "added") {
      const set = affinity.get(e.browserId) ?? new Set<string>();
      set.add(producerEntity); affinity.set(e.browserId, set);
    }
    pairs.set(key, pair);
    const perProducer = exhibitorUsers.get(producerEntity) ?? new Map<string, Pair>();
    perProducer.set(e.browserId, pair); exhibitorUsers.set(producerEntity, perProducer);
  }
  for (const e of latestProfile.values()) {
    if (e.role) measure("profile_role", e.role, e);
    if (e.attendance) measure("profile_attendance", e.attendance, e);
  }
  for (const e of latestExperience.values()) measure("experience", `${e.feedbackCategory} · ${e.rating}/5`, e);
  const affinityUsers = new Map<string, Set<string>>();
  for (const [browser, ids] of affinity) {
    const list = [...ids].sort();
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const key = JSON.stringify([list[i], list[j]]);
      const users = affinityUsers.get(key) ?? new Set<string>(); users.add(browser); affinityUsers.set(key, users);
    }
  }
  for (const [key, users] of affinityUsers) if (users.size >= 3) {
    const names = JSON.parse(key).map((id: string) => producerById.get(id)!.name);
    measures.set(key, { group: "affinity", label: names.join(" + "), value: users.size, users });
  }
  const demand = new Map<string, JourneyReport["demand"][number]>();
  for (const e of searches) {
    if (!e.query) continue;
    const row = demand.get(e.query) ?? { query: e.query, searches: 0, noResults: 0, fewResults: 0, withoutOpen: 0, pending: 0 };
    row.searches++;
    if (e.resultCount === 0) row.noResults++;
    else {
      if (e.resultCount! <= 3) row.fewResults++;
      const deadline = e.createdAt.getTime() + 30 * 60_000;
      const opened = (opensByQuery.get(`${e.browserId}:${e.sessionId}:${e.queryId}`) ?? [])
        .some(o => o.createdAt >= e.createdAt && o.createdAt.getTime() <= deadline);
      if (!opened && now.getTime() >= deadline) row.withoutOpen++;
      else if (!opened) row.pending++;
    }
    demand.set(e.query, row);
  }
  return {
    browsers: browsers.size, sessions: new Set(events.map(e => `${e.browserId}:${e.sessionId}`)).size,
    events: events.length, activeSecondsMean: browsers.size ? events.reduce((sum, e) => sum + (e.kind === "active_seconds" ? e.seconds ?? 0 : 0), 0) / browsers.size : 0,
    favoritePairs: favoritePairs.size, convertedPairs: convertedPairs.size,
    from: events[0]?.createdAt.toISOString() ?? null,
    fair: "21–23 novembre 2026 · 09:00–21:00 · Europe/Rome",
    measures: [...measures.values()].map(({ users, ...r }) => ({ ...r, browsers: users.size })).sort((a, b) => b.value - a.value),
    demand: [...demand.values()].sort((a, b) => b.searches - a.searches),
    exhibitors: [...exhibitorUsers].map(([id, users]) => {
      const list = [...users.values()];
      return { name: producerById.get(id)!.name, exposed: list.filter(p => p.exposed).length, opened: list.filter(p => p.opened).length,
        favorited: list.filter(p => p.favorited).length, visited: list.filter(p => p.visited).length,
        funnelOpened: list.filter(p => p.stage >= 2).length, funnelFavorited: list.filter(p => p.stage >= 3).length, funnelVisited: list.filter(p => p.stage >= 4).length };
    }).sort((a, b) => b.opened - a.opened || b.exposed - a.exposed),
  };
}
