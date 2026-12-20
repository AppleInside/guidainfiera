import catalogue from "@/data/fivi-data.json";

export const normalize = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "")
  .replace(/[’‘`´]/g, "'").toLocaleLowerCase("it-IT");
const slug = (value: string) => normalize(value).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "item";
export function entityId(value: string) {
  const normalized = normalize(value);
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i++) hash = Math.imul(hash ^ normalized.charCodeAt(i), 16777619);
  const suffix = (hash >>> 0).toString(36);
  return `${normalized.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 79 - suffix.length) || "entity"}-${suffix}`;
}
export type CatalogProducer = typeof catalogue.producers[number];
export type CatalogWine = typeof catalogue.wines[number];
export const producerId = (p: CatalogProducer) => entityId(normalize(p.name));
export const wineId = (w: CatalogWine) => entityId([
  normalize(w.producer), normalize(w.name), normalize(w.vintage), normalize(`${w.appellation}|${w.type}`),
].join("|"));
export const producerById = new Map(catalogue.producers.map(p => [producerId(p), p]));
export const wineById = new Map(catalogue.wines.map(w => [wineId(w), w]));
export const winesByProducer = new Map<string, CatalogWine[]>();
for (const wine of catalogue.wines) {
  const id = entityId(normalize(wine.producer));
  const list = winesByProducer.get(id) ?? [];
  list.push(wine); winesByProducer.set(id, list);
}
// Old action IDs used a truncated slug. Only accept unambiguous aliases.
const aliases = new Map<string, string | null>();
for (const [id, p] of producerById) {
  const alias = slug(p.name);
  aliases.set(alias, aliases.has(alias) ? null : id);
}
for (const [id, w] of wineById) {
  const alias = slug([normalize(w.producer), normalize(w.name), normalize(w.vintage), normalize(`${w.appellation}|${w.type}`)].join("|"));
  aliases.set(alias, aliases.has(alias) ? null : id);
}
export const canonicalId = (id: string) => producerById.has(id) || wineById.has(id) ? id : aliases.get(id) ?? null;
export function wineAttributes(wine: CatalogWine) {
  return [
    ...wine.grapes.split(/[,;+\/]/u).map(g => ["grapes", g.replace(/\d+(?:[.,]\d+)?\s*%/g, "").trim()] as const),
    ["appellation", wine.appellation], ["region", wine.region], ["type", wine.type],
  ].filter((pair) => pair[1].trim() && pair[1] !== "-");
}
export const allWines = catalogue.wines;
