import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { contestsTable } from "./contests";

export const entriesTable = pgTable("entries", {
  id: serial("id").primaryKey(),
  contestId: integer("contest_id").notNull().references(() => contestsTable.id, { onDelete: "cascade" }),
  enteredAt: timestamp("entered_at").notNull().defaultNow(),
  outcome: text("outcome"), // "win" | "loss" | null
  notes: text("notes"),
});

export const insertEntrySchema = createInsertSchema(entriesTable).omit({ id: true, enteredAt: true });
export type InsertEntry = z.infer<typeof insertEntrySchema>;
export type Entry = typeof entriesTable.$inferSelect;
