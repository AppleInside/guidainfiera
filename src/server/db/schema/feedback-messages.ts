import { index, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

/** Free-text opinions left in the app ("Cosa possiamo migliorare?"). Anonymous: no user or device data. */
export const feedbackMessagesTable = pgTable("feedback_messages", {
  id: serial("id").primaryKey(),
  message: text("message").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("feedback_messages_created_at_idx").on(table.createdAt)]);

export type FeedbackMessage = typeof feedbackMessagesTable.$inferSelect;
