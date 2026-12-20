import { boolean, doublePrecision, index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

// Pseudonymous opt-in events. No IP, user agent, account, email or device fingerprint.
export const journeyEventsTable = pgTable("journey_events", {
  eventId: uuid("event_id").primaryKey(),
  browserId: text("browser_id").notNull(),
  sessionId: text("session_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  // NULL on older rows: do not fabricate edition, arrival time, origin or test status.
  receivedAt: timestamp("received_at", { withTimezone: true }),
  editionId: text("edition_id"),
  producerId: text("producer_id"),
  wineId: text("wine_id"),
  standId: text("stand_id"),
  origin: text("origin"),
  isTest: boolean("is_test"),
  resultPosition: integer("result_position"),
  visibleRatio: doublePrecision("visible_ratio"),
  visibleMs: integer("visible_ms"),
  kind: text("kind").notNull(),
  action: text("action").notNull().default("count"),
  entityId: text("entity_id"),
  queryId: uuid("query_id"),
  query: text("query"),
  searchConfirmation: text("search_confirmation"),
  state: jsonb("state").$type<{
    favorites: string[]; visited: string[]; tasted: string[];
    producerRatings: { entityId: string; rating: number }[];
    wineRatings: { entityId: string; rating: number }[];
  }>(),
  resultCount: integer("result_count"),
  seconds: integer("seconds"),
  source: text("source"),
  role: text("role"),
  attendance: text("attendance"),
  feedbackCategory: text("feedback_category"),
  rating: integer("rating"),
}, (table) => ({
  byTime: index("journey_events_time_idx").on(table.createdAt),
  byEdition: index("journey_events_edition_time_idx").on(table.editionId, table.createdAt),
  byBrowser: index("journey_events_browser_time_idx").on(table.browserId, table.createdAt),
}));
export const insertJourneyEventSchema = createInsertSchema(journeyEventsTable).omit({ createdAt: true });
export type JourneyEvent = typeof journeyEventsTable.$inferSelect;
export type InsertJourneyEvent = z.infer<typeof insertJourneyEventSchema>;
