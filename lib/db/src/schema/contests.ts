import { pgTable, serial, text, real, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const contestsTable = pgTable("contests", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  url: text("url").notNull(),
  sponsor: text("sponsor").notNull().default(""),
  prize: text("prize").notNull().default(""),
  valueEstimate: real("value_estimate").notNull().default(0),
  region: text("region").notNull().default("US"),
  endDate: timestamp("end_date"),
  amoe: boolean("amoe").notNull().default(false),
  effortLevel: text("effort_level").notNull().default("low"),
  competitionLevel: text("competition_level").notNull().default("unknown"),
  score: real("score").notNull().default(0),
  entered: boolean("entered").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertContestSchema = createInsertSchema(contestsTable).omit({ id: true, createdAt: true });
export type InsertContest = z.infer<typeof insertContestSchema>;
export type Contest = typeof contestsTable.$inferSelect;
