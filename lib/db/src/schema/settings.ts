import { pgTable, serial, text, real, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const settingsTable = pgTable("settings", {
  id: serial("id").primaryKey(),
  userRegion: text("user_region").notNull().default("US"),
  userEmail: text("user_email").notNull().default(""),
  runIntervalMinutes: integer("run_interval_minutes").notNull().default(60),
  localBonus: real("local_bonus").notNull().default(2.0),
  amoeBonus: real("amoe_bonus").notNull().default(1.5),
  lowCompetitionBonus: real("low_competition_bonus").notNull().default(2.5),
  highValueBonus: real("high_value_bonus").notNull().default(1.0),
  effortPenalty: real("effort_penalty").notNull().default(-1.5),
});

export const insertSettingsSchema = createInsertSchema(settingsTable).omit({ id: true });
export type InsertSettings = z.infer<typeof insertSettingsSchema>;
export type Settings = typeof settingsTable.$inferSelect;
