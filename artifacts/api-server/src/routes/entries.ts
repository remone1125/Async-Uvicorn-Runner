import { Router } from "express";
import { eq } from "drizzle-orm";
import { db, entriesTable, contestsTable } from "@workspace/db";
import {
  CreateEntryBody,
  UpdateEntryParams,
  UpdateEntryBody,
} from "@workspace/api-zod";

const router = Router();

// GET /entries
router.get("/entries", async (_req, res): Promise<void> => {
  const entries = await db
    .select({
      id: entriesTable.id,
      contestId: entriesTable.contestId,
      enteredAt: entriesTable.enteredAt,
      outcome: entriesTable.outcome,
      notes: entriesTable.notes,
      contest: {
        id: contestsTable.id,
        title: contestsTable.title,
        url: contestsTable.url,
        sponsor: contestsTable.sponsor,
        prize: contestsTable.prize,
        valueEstimate: contestsTable.valueEstimate,
        region: contestsTable.region,
        endDate: contestsTable.endDate,
        amoe: contestsTable.amoe,
        effortLevel: contestsTable.effortLevel,
        competitionLevel: contestsTable.competitionLevel,
        score: contestsTable.score,
        entered: contestsTable.entered,
        createdAt: contestsTable.createdAt,
      },
    })
    .from(entriesTable)
    .leftJoin(contestsTable, eq(entriesTable.contestId, contestsTable.id))
    .orderBy(entriesTable.enteredAt);

  res.json(entries.reverse());
});

// GET /entries/stats
router.get("/entries/stats", async (_req, res): Promise<void> => {
  const entries = await db
    .select({
      id: entriesTable.id,
      outcome: entriesTable.outcome,
      contestId: entriesTable.contestId,
    })
    .from(entriesTable);

  const wins = entries.filter((e) => e.outcome === "win").length;
  const losses = entries.filter((e) => e.outcome === "loss").length;
  const pending = entries.filter((e) => !e.outcome).length;
  const total = entries.length;
  const winRate = wins + losses > 0 ? wins / (wins + losses) : 0;

  // sum value of won contests
  let totalValueWon = 0;
  if (wins > 0) {
    const winContestIds = entries
      .filter((e) => e.outcome === "win")
      .map((e) => e.contestId);

    const wonContests = await db
      .select({ valueEstimate: contestsTable.valueEstimate })
      .from(contestsTable);

    totalValueWon = wonContests
      .filter((c) => winContestIds.includes(c.valueEstimate as unknown as number))
      .reduce((s, c) => s + (c.valueEstimate ?? 0), 0);
  }

  res.json({ total, wins, losses, pending, winRate, totalValueWon });
});

// POST /entries
router.post("/entries", async (req, res): Promise<void> => {
  const parsed = CreateEntryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [entry] = await db
    .insert(entriesTable)
    .values({ contestId: parsed.data.contestId, notes: parsed.data.notes })
    .returning();

  // Mark contest as entered
  await db
    .update(contestsTable)
    .set({ entered: true })
    .where(eq(contestsTable.id, parsed.data.contestId));

  res.status(201).json(entry);
});

// PATCH /entries/:id
router.patch("/entries/:id", async (req, res): Promise<void> => {
  const params = UpdateEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateEntryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [updated] = await db
    .update(entriesTable)
    .set(parsed.data)
    .where(eq(entriesTable.id, params.data.id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Entry not found" });
    return;
  }

  res.json(updated);
});

export default router;
