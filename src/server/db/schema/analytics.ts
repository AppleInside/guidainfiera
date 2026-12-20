import { date, integer, pgTable, text, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const analyticsDailyTable = pgTable("analytics_daily", {
  day: date("day", { mode: "string" }).notNull(),
  metric: text("metric").notNull(),
  dimensionKey: text("dimension_key").notNull().default(""),
  label: text("label").notNull().default(""),
  action: text("action").notNull().default("count"),
  count: integer("count").notNull().default(0),
}, (table) => ({
  uniqueMetric: uniqueIndex("analytics_daily_unique").on(
    table.day, table.metric, table.dimensionKey, table.label, table.action,
  ),
}));

export const insertAnalyticsDailySchema = createInsertSchema(analyticsDailyTable);
export type InsertAnalyticsDaily = z.infer<typeof insertAnalyticsDailySchema>;
export type AnalyticsDaily = typeof analyticsDailyTable.$inferSelect;