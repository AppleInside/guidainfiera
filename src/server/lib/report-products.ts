import type { JourneyEvent } from "@workspace/db";
import type { ReportItem, ReportProduct, ReportProducts } from "@workspace/api-zod";
import { buildJourneyReport, fairEnd, fairStart } from "./journey-report";
import { producerById, wineById, entityId, normalize } from "./journey-catalog";
import { currentStates } from "./journey-state";

const item = (label: string, value: number, unit: string, detail = ""): ReportItem => ({ label, value, unit, detail });
const notes = [
  "Solo browser consenzienti dell’edizione FIVI Bologna 2026; prove riconosciute escluse. Un browser non è una persona unica.",
  "Copertura massima: ultimi 180 giorni disponibili, non necessariamente l’intera edizione. Nessun dato storico ricostruito.",
  "Ricerche: solo conferma con Cerca o azione su un risultato. Le vecchie ricerche registrate dopo una pausa non sono incluse.",
  "Stato corrente osservato: ultima fotografia completa ricevuta da ogni browser, anche vuota. Non è lo stato in tempo reale dei telefoni disconnessi.",
  "La prima fotografia può includere elementi salvati in precedenza: non prova quando sono stati aggiunti. La cronologia conta invece le modifiche osservate.",
  "Visite e assaggi sono dichiarati nell’app: non attestano ingressi fisici, acquisti o vendite. Un’esposizione non prova lettura, interesse o scoperta.",
  "Dati esplorativi e non rappresentativi dell’intero pubblico. Medie delle valutazioni correnti visibili da 3 browser: soglia di cautela, non solidità statistica.",
];
const wineProducer = (id: string) => {
  const wine = wineById.get(id);
  return wine ? entityId(normalize(wine.producer)) : null;
};
function countsByEntity(states: JourneyEvent[], group: "favorites" | "visited" | "tasted") {
  const counts = new Map<string, number>();
  for (const event of states) for (const id of new Set(event.state![group])) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}
function currentRatings(states: JourneyEvent[], key: "producerRatings" | "wineRatings") {
  const result = new Map<string, number[]>();
  for (const event of states) for (const rating of event.state![key]) {
    const ratings = result.get(rating.entityId) ?? []; ratings.push(rating.rating); result.set(rating.entityId, ratings);
  }
  return result;
}
export function buildReportProducts(input: JourneyEvent[], now = new Date()): ReportProducts {
  const events = input.filter(e => e.editionId === "fivi-bologna-2026" && e.isTest === false && e.createdAt <= now);
  const before = events.filter(e => e.createdAt < fairStart);
  const after = events.filter(e => e.createdAt >= fairStart);
  const preCutoff = now < fairStart ? now : new Date(fairStart.getTime() - 1);
  const preStates = currentStates(events, preCutoff), allStates = currentStates(events, now);
  const preData = buildJourneyReport(before, now), postData = buildJourneyReport(after, now);
  const favorites = countsByEntity(allStates, "favorites");
  const producerRatings = currentRatings(allStates, "producerRatings"), wineRatings = currentRatings(allStates, "wineRatings");
  const history = (rows: JourneyEvent[], kind: string, label: string, id?: string) => ["added", "removed"].map(action =>
    item(`${label}: ${action === "added" ? "aggiunte" : "rimozioni"}`,
      rows.filter(e => e.kind === kind && e.action === action && (!id || e.entityId === id)).length, "azioni", "Cronologia, non stato corrente né persone."));
  const currentFavoriteItems = (states: JourneyEvent[]) => countsByEntity(states, "favorites").map(([id, count]) =>
    item(producerById.get(id)?.name ?? id, count, "browser con preferito salvato", "Stato all’ultima osservazione entro il termine del report."));
  const interests = preData.measures.filter(m => m.group.startsWith("interest_") && m.label.includes("ricerca esplicita"));
  const pre: ReportProduct = {
    title: "Report pre-fiera", period: `Prima del 21/11/2026 ore 09:00 Europe/Rome; aggiornato fino al ${new Intl.DateTimeFormat("it-IT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Rome" }).format(preCutoff)}`,
    browsers: new Set(before.map(e => e.browserId)).size, notes,
    sections: [
      { title: "Interessi emersi dalle ricerche confermate", items: interests.map(m => item(m.label, m.browsers, "browser", `Categoria ${m.group}; ${m.value} ricerche. Non misura crescita nel tempo.`)) },
      { title: "Produttori salvati — stato osservato pre-fiera", items: currentFavoriteItems(preStates) },
      { title: "Domanda non soddisfatta e da approfondire", items: preData.demand.map(d => item(d.query, d.noResults, "ricerche senza risultati", `${d.searches} conferme; ${d.fewResults} con 1–3 banchi; ${d.withoutOpen} senza apertura entro 30 minuti; ${d.pending} in attesa. Mancata apertura non prova insoddisfazione.`)) },
      { title: "Temi candidati per comunicazione e degustazioni", items: interests.slice(0, 10).map(m => item(m.label, m.browsers, "browser", "Spunto basato sulle ricerche osservate, non raccomandazione validata né previsione di domanda.")) },
      { title: "Cronologia preferiti pre-fiera", items: history(before, "producer_favorite", "Preferiti") },
      { title: "Copertura dello stato osservato", items: [
        item("Browser con fotografia completa entro l’apertura", preStates.length, "browser",
          `Su ${preData.browsers} browser osservati prima della fiera. L’assenza di una fotografia è uno stato ignoto, non una lista vuota.`),
      ] },
    ],
  };
  const uniqueActions = (rows: JourneyEvent[], kind: string) => new Set(rows.filter(e => e.kind === kind && e.action === "added").map(e => `${e.browserId}:${e.entityId}`)).size;
  const averages = (ratings: Map<string, number[]>, wine: boolean) => [...ratings].filter(([, values]) => values.length >= 3).map(([id, values]) =>
    item(wine ? `${wineById.get(id)?.name ?? id} — ${wineById.get(id)?.producer ?? ""}` : producerById.get(id)?.name ?? id,
      values.reduce((a, b) => a + b, 0) / values.length, "stelle medie correnti / 5", `${values.length} browser con voto corrente osservato; un voto per browser ed elemento.`));
  const post: ReportProduct = {
    title: "Report post-fiera", period: "Dal 21/11/2026 ore 09:00 Europe/Rome fino alla generazione; include fiera e attività successive",
    browsers: new Set(after.map(e => e.browserId)).size,
    notes: [...notes, ...(now <= fairEnd ? ["Report non definitivo: la fiera non è ancora terminata. I dati futuri non sono stimati."] : [])],
    sections: [
      { title: "Visite e assaggi dichiarati — nuove azioni dal giorno di apertura", items: [
        item("Vignaioli segnati visitati", uniqueActions(after, "producer_visited"), "coppie browser-vignaiolo", "Deduplicato nel periodo, non persone né visite fisiche."),
        item("Vini segnati assaggiati", uniqueActions(after, "wine_tasted"), "coppie browser-vino", "Deduplicato nel periodo; gli elementi già presenti alla prima fotografia non vengono datati retroattivamente."),
      ] },
      { title: "Scoperta degli espositori — indicatori osservabili, non familiarità", items: postData.exhibitors.map(p => item(p.name, p.opened, "browser con apertura", `${p.exposed} browser esposti; ${p.funnelOpened} aperture successive a esposizione. Non sappiamo se il vignaiolo fosse già conosciuto.`)) },
      { title: "Gradimento dei vignaioli — voti correnti osservati", items: averages(producerRatings, false) },
      { title: "Gradimento dei vini — voti correnti osservati", items: averages(wineRatings, true) },
      { title: "Distribuzione dell’attività e feedback esperienza", items: postData.measures.filter(m => ["area", "time_slot", "experience"].includes(m.group)).map(m => item(m.label, m.value, "azioni/risposte", `${m.browsers} browser; categoria ${m.group}.`)) },
      { title: "Preferiti — stato corrente osservato", items: currentFavoriteItems(allStates) },
      { title: "Cronologia delle modifiche dal giorno di apertura", items: [
        ...history(after, "producer_favorite", "Preferiti"),
        ...history(after, "producer_visited", "Visitati"), ...history(after, "wine_tasted", "Assaggiati"),
        item("Valutazioni vignaioli inviate o modificate", after.filter(e => e.kind === "producer_rating").length, "azioni"),
        item("Valutazioni vini inviate o modificate", after.filter(e => e.kind === "wine_rating").length, "azioni"),
      ] },
      { title: "Copertura dello stato corrente osservato", items: [
        item("Browser con fotografia completa ricevuta", allStates.length, "browser",
          `Su ${new Set(events.map(e => e.browserId)).size} browser osservati nell’edizione disponibile. I browser senza fotografia non vengono trattati come liste vuote.`),
      ] },
    ],
  };
  const allData = buildJourneyReport(events, now);
  const currentFavorites = new Map(favorites);
  const flows = new Map(allData.exhibitors.map(p => [p.name, p]));
  const producerEvents = new Map<string, JourneyEvent[]>();
  const producerBrowsers = new Map<string, Set<string>>();
  const remember = (id: string, browser: string) => {
    const browsers = producerBrowsers.get(id) ?? new Set<string>();
    browsers.add(browser); producerBrowsers.set(id, browsers);
  };
  for (const event of events) {
    const id = event.producerId ?? (event.entityId && (wineProducer(event.entityId) ?? event.entityId));
    if (!id || !producerById.has(id)) continue;
    const rows = producerEvents.get(id) ?? []; rows.push(event); producerEvents.set(id, rows);
    remember(id, event.browserId);
  }
  const currentVisitCounts = new Map(countsByEntity(allStates, "visited"));
  const currentTasteCounts = new Map<string, number>();
  for (const state of allStates) {
    for (const id of [...state.state!.favorites, ...state.state!.visited, ...state.state!.producerRatings.map(r => r.entityId)]) remember(id, state.browserId);
    for (const wine of state.state!.tasted) {
      const id = wineProducer(wine);
      if (id) { remember(id, state.browserId); currentTasteCounts.set(id, (currentTasteCounts.get(id) ?? 0) + 1); }
    }
    for (const rating of state.state!.wineRatings) {
      const id = wineProducer(rating.entityId); if (id) remember(id, state.browserId);
    }
  }
  const exhibitors = [...producerById].map(([id, producer]) => {
    const flow = flows.get(producer.name), rows = producerEvents.get(id) ?? [];
    const currentVisits = currentVisitCounts.get(id) ?? 0, currentTastings = currentTasteCounts.get(id) ?? 0;
    const scores = producerRatings.get(id) ?? [];
    return {
      producerId: id, name: producer.name, location: `Padiglione ${producer.pavilion} · Corsia ${producer.aisle} · Stand ${producer.stand}`,
      report: {
        title: `Scheda espositore — ${producer.name}`, period: "Edizione 2026, ultimi 180 giorni disponibili fino alla generazione",
        browsers: producerBrowsers.get(id)?.size ?? 0,
        notes: [...notes, "Documento per l’organizzatore: nessun identificativo di browser o contatto personale incluso. I salvataggi non sono lead commerciali."],
        sections: [
          { title: "Visibilità e aperture", items: [
            item("Esposizioni effettive", flow?.exposed ?? 0, "browser", "Almeno metà elemento visibile per un secondo; non lettura."),
            item("Aperture scheda", flow?.opened ?? 0, "browser"),
          ] },
          { title: "Stato corrente osservato", items: [
            item("Preferiti attualmente salvati", currentFavorites.get(id) ?? 0, "browser", "Ultima osservazione ricevuta."),
            item("Vignaiolo presente nei visitati", currentVisits, "browser"),
            item("Vini presenti negli assaggiati", currentTastings, "coppie browser-vino"),
            ...(scores.length >= 3 ? [item("Valutazione corrente media", scores.reduce((a, b) => a + b, 0) / scores.length, "stelle / 5", `${scores.length} browser con voto corrente osservato.`)] : []),
          ] },
          { title: "Cronologia modifiche e percorso", items: [
            ...history(rows, "producer_favorite", "Preferiti", id),
            item("Valutazioni vignaiolo inviate o modificate", rows.filter(e => e.kind === "producer_rating").length, "azioni"),
            item("Visite dopo esposizione → apertura → preferito", flow?.funnelVisited ?? 0, "browser", "Solo sequenze osservate; non conversione commerciale."),
          ] },
        ],
      },
    };
  });
  return { edition: "FIVI Bologna 2026", generatedAt: now.toISOString(), pre, post, exhibitors };
}
