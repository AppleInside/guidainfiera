import { boolean, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const mqttConfigTable = pgTable("mqtt_config", {
  id: integer("id").primaryKey().default(1),
  encryptedConfig: text("encrypted_config").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertMqttConfigSchema = createInsertSchema(mqttConfigTable);
export type InsertMqttConfig = z.infer<typeof insertMqttConfigSchema>;
export type MqttConfig = typeof mqttConfigTable.$inferSelect;