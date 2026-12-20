import { pgTable, text, integer, jsonb, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

// Account data is operational, never a source for analytics or commercial reports.
export const personalProfilesTable = pgTable("personal_profiles", {
  userId: text("user_id").primaryKey(),
  version: integer("version").notNull().default(0),
  state: jsonb("state").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
export const insertPersonalProfileSchema = createInsertSchema(personalProfilesTable);
export type PersonalProfile = typeof personalProfilesTable.$inferSelect;
