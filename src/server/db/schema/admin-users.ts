import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

/** Administrators by email (lowercase). ADMIN_EMAIL on the server stays valid as well. */
export const adminUsersTable = pgTable("admin_users", {
  email: text("email").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type AdminUser = typeof adminUsersTable.$inferSelect;
