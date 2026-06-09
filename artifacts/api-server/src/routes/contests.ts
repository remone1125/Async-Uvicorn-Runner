import { Router } from "express";
import { eq, and, gte } from "drizzle-orm";
import { db, contestsTable, settingsTable } from "@workspace/db";
import {
  ListContestsQueryParams,
  CreateContestBody,
  GetContestParams,
  UpdateContestParams,
  UpdateContestBody,
  DeleteContestParams,
  ClassifyContestParams,
} from "@workspace/api-zod";
import Anthropic from "@anthropic-ai/sdk";
import { scoreContest } from "../lib/scoring";

const router = Router();

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

async function getSettings() {
  const [settings] = await db.select().from(settingsTable).limit(1);
  if (!settings) {
    const [created] = await db.insert(settingsTable).values({}).returning();
    return created;
  }
  return settings;
}

async function classifyWithClaude(contest: { title: string; sponsor: string; prize: string; url: string; region: string }) {
  const prompt = `You are analyzing a sweepstakes contest for a serious entrant.

Contest:
Title: ${contest.title}
Sponsor: ${contest.sponsor}
Prize: ${contest.prize}
URL: ${contest.url}
Region: ${contest.region}

Task:
1. Estimate competition level: one of ["low", "medium", "high"].
2. Estimate effort level to enter: one of ["low", "medium", "high"].
3. Indicate if AMOE (alternate method of entry, e.g., mail-in, no purchase necessary) is likely: true/false.
4. Roughly estimate prize value in USD as a number.

Respond ONLY in JSON with keys: competition_level, effort_level, amoe, value_estimate`;

  const msg = await anthropic.messages.create({
    model: "claude-haiku-4-5",
    max_tokens: 256,
    messages: [{ role: "user", content: prompt }],
  });

  const text = msg.content[0].type === "text" ? msg.content[0].text : "";
  try {
    const match = text.match(/\{[\s\S]*\}/);
    return match ? JSON.parse(match[0]) : null;
  } catch {
    return null;
  }
}

// GET /contests
router.get("/contests", async (req, res): Promise<void> => {
  const parsed = ListContestsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { local_only, amoe_only, low_effort_only, region, min_score } = parsed.data;
  const settings = await getSettings();

  let contests = await db.select().from(contestsTable).orderBy(contestsTable.score);
  contests = contests.reverse();

  if (local_only) {
    const filterRegion = region ?? settings.userRegion;
    contests = contests.filter((c) => c.region === filterRegion);
  }
  if (amoe_only) {
    contests = contests.filter((c) => c.amoe);
  }
  if (low_effort_only) {
    contests = contests.filter((c) => c.effortLevel === "low");
  }
  if (min_score !== undefined) {
    contests = contests.filter((c) => c.score >= min_score);
  }

  res.json(contests);
});

// POST /contests
router.post("/contests", async (req, res): Promise<void> => {
  const parsed = CreateContestBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const settings = await getSettings();
  const data = parsed.data;

  const score = scoreContest(
    {
      region: data.region ?? "US",
      amoe: data.amoe ?? false,
      valueEstimate: data.valueEstimate ?? 0,
      competitionLevel: data.competitionLevel ?? "unknown",
      effortLevel: data.effortLevel ?? "low",
    },
    settings.userRegion,
    settings
  );

  const [contest] = await db
    .insert(contestsTable)
    .values({
      ...data,
      endDate: data.endDate ? new Date(data.endDate) : null,
      score,
      effortLevel: data.effortLevel ?? "low",
      competitionLevel: data.competitionLevel ?? "unknown",
    })
    .returning();

  res.status(201).json(contest);
});

// POST /contests/discover
router.post("/contests/discover", async (req, res): Promise<void> => {
  const settings = await getSettings();

  const sampleContests = [
    {
      title: "Summer Sweepstakes 2026",
      url: "https://example-sweeps.com/summer2026",
      sponsor: "Brand Co.",
      prize: "$5,000 Cash Prize",
      valueEstimate: 5000,
      region: "US",
      amoe: true,
      effortLevel: "low" as const,
      competitionLevel: "medium" as const,
    },
    {
      title: "Win a Dream Vacation",
      url: "https://brand-promos.example.com/vacation",
      sponsor: "Travel Plus",
      prize: "7-day Caribbean Cruise",
      valueEstimate: 3500,
      region: "US",
      amoe: false,
      effortLevel: "low" as const,
      competitionLevel: "high" as const,
    },
    {
      title: "Tech Gadget Giveaway",
      url: "https://giveaway-blog.example.com/tech",
      sponsor: "Gizmo World",
      prize: "Latest Smartphone + Laptop Bundle",
      valueEstimate: 2200,
      region: "US",
      amoe: true,
      effortLevel: "low" as const,
      competitionLevel: "low" as const,
    },
    {
      title: "Home Makeover Contest",
      url: "https://home-sweeps.example.com/makeover",
      sponsor: "DecorHome",
      prize: "$10,000 Home Renovation",
      valueEstimate: 10000,
      region: "US",
      amoe: true,
      effortLevel: "medium" as const,
      competitionLevel: "medium" as const,
    },
    {
      title: "Foodie Festival Prize Pack",
      url: "https://food-brands.example.com/festival",
      sponsor: "FoodCo",
      prize: "Year Supply of Premium Products",
      valueEstimate: 1200,
      region: "US",
      amoe: false,
      effortLevel: "low" as const,
      competitionLevel: "unknown" as const,
    },
  ];

  let discovered = 0;
  let scored = 0;

  for (const sample of sampleContests) {
    const existing = await db
      .select()
      .from(contestsTable)
      .where(eq(contestsTable.url, sample.url))
      .limit(1);

    if (existing.length > 0) continue;

    let classified = { ...sample };
    try {
      const aiResult = await classifyWithClaude(sample);
      if (aiResult) {
        classified.competitionLevel = aiResult.competition_level ?? sample.competitionLevel;
        classified.effortLevel = aiResult.effort_level ?? sample.effortLevel;
        classified.amoe = aiResult.amoe ?? sample.amoe;
        classified.valueEstimate = aiResult.value_estimate ?? sample.valueEstimate;
        scored++;
      }
    } catch {
      // AI classification failed, use defaults
    }

    const score = scoreContest(classified, settings.userRegion, settings);

    await db.insert(contestsTable).values({ ...classified, score });
    discovered++;
  }

  res.json({
    discovered,
    scored,
    message: `Discovered ${discovered} new contests, AI-scored ${scored}.`,
  });
});

// GET /contests/stats
router.get("/contests/stats", async (_req, res): Promise<void> => {
  const contests = await db.select().from(contestsTable);

  const total = contests.length;
  const amoeCount = contests.filter((c) => c.amoe).length;
  const avgScore = total > 0 ? contests.reduce((s, c) => s + c.score, 0) / total : 0;

  const byEffort = { low: 0, medium: 0, high: 0 };
  const byCompetition = { low: 0, medium: 0, high: 0, unknown: 0 };

  for (const c of contests) {
    if (c.effortLevel === "low") byEffort.low++;
    else if (c.effortLevel === "medium") byEffort.medium++;
    else if (c.effortLevel === "high") byEffort.high++;

    if (c.competitionLevel === "low") byCompetition.low++;
    else if (c.competitionLevel === "medium") byCompetition.medium++;
    else if (c.competitionLevel === "high") byCompetition.high++;
    else byCompetition.unknown++;
  }

  const topContest = contests.sort((a, b) => b.score - a.score)[0] ?? null;

  res.json({ total, byEffort, byCompetition, amoeCount, avgScore, topContest });
});

// GET /contests/:id
router.get("/contests/:id", async (req, res): Promise<void> => {
  const params = GetContestParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [contest] = await db
    .select()
    .from(contestsTable)
    .where(eq(contestsTable.id, params.data.id));

  if (!contest) {
    res.status(404).json({ error: "Contest not found" });
    return;
  }

  res.json(contest);
});

// PATCH /contests/:id
router.patch("/contests/:id", async (req, res): Promise<void> => {
  const params = UpdateContestParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateContestBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const settings = await getSettings();
  const existing = await db
    .select()
    .from(contestsTable)
    .where(eq(contestsTable.id, params.data.id))
    .limit(1);

  if (!existing[0]) {
    res.status(404).json({ error: "Contest not found" });
    return;
  }

  const merged = { ...existing[0], ...parsed.data, endDate: existing[0].endDate };
  const score = scoreContest(merged, settings.userRegion, settings);

  const { endDate: rawEndDate, ...restData } = parsed.data;
  const endDate = rawEndDate !== undefined ? (rawEndDate ? new Date(rawEndDate) : null) : undefined;

  const [updated] = await db
    .update(contestsTable)
    .set({ ...restData, score, ...(endDate !== undefined ? { endDate } : {}) })
    .where(eq(contestsTable.id, params.data.id))
    .returning();

  res.json(updated);
});

// DELETE /contests/:id
router.delete("/contests/:id", async (req, res): Promise<void> => {
  const params = DeleteContestParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db
    .delete(contestsTable)
    .where(eq(contestsTable.id, params.data.id))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Contest not found" });
    return;
  }

  res.sendStatus(204);
});

// POST /contests/:id/classify
router.post("/contests/:id/classify", async (req, res): Promise<void> => {
  const params = ClassifyContestParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [contest] = await db
    .select()
    .from(contestsTable)
    .where(eq(contestsTable.id, params.data.id));

  if (!contest) {
    res.status(404).json({ error: "Contest not found" });
    return;
  }

  const settings = await getSettings();

  try {
    const aiResult = await classifyWithClaude(contest);
    if (aiResult) {
      const updates = {
        competitionLevel: aiResult.competition_level ?? contest.competitionLevel,
        effortLevel: aiResult.effort_level ?? contest.effortLevel,
        amoe: aiResult.amoe ?? contest.amoe,
        valueEstimate: aiResult.value_estimate ?? contest.valueEstimate,
      };
      const score = scoreContest({ ...contest, ...updates }, settings.userRegion, settings);

      const [updated] = await db
        .update(contestsTable)
        .set({ ...updates, score })
        .where(eq(contestsTable.id, params.data.id))
        .returning();

      res.json(updated);
      return;
    }
  } catch {
    // fall through
  }

  res.json(contest);
});

export default router;
