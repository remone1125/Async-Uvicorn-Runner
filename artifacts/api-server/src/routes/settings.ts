import { Router } from "express";
import { eq } from "drizzle-orm";
import { db, settingsTable, contestsTable } from "@workspace/db";
import { UpdateSettingsBody } from "@workspace/api-zod";
import { scoreContest } from "../lib/scoring";

const router = Router();

async function ensureSettings() {
  const [settings] = await db.select().from(settingsTable).limit(1);
  if (!settings) {
    const [created] = await db.insert(settingsTable).values({}).returning();
    return created;
  }
  return settings;
}

// GET /settings
router.get("/settings", async (_req, res): Promise<void> => {
  const settings = await ensureSettings();
  res.json(settings);
});

// PATCH /settings
router.patch("/settings", async (req, res): Promise<void> => {
  const parsed = UpdateSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const current = await ensureSettings();

  const [updated] = await db
    .update(settingsTable)
    .set(parsed.data)
    .where(eq(settingsTable.id, current.id))
    .returning();

  // Re-score all contests with new weights
  const newSettings = updated;
  const contests = await db.select().from(contestsTable);
  for (const contest of contests) {
    const newScore = scoreContest(contest, newSettings.userRegion, newSettings);
    if (newScore !== contest.score) {
      await db
        .update(contestsTable)
        .set({ score: newScore })
        .where(eq(contestsTable.id, contest.id));
    }
  }

  res.json(updated);
});

export default router;
