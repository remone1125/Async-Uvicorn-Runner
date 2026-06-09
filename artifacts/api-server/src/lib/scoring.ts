import type { Contest } from "@workspace/db";

export interface ScoringWeights {
  localBonus: number;
  amoeBonus: number;
  lowCompetitionBonus: number;
  highValueBonus: number;
  effortPenalty: number;
}

export function scoreContest(contest: Partial<Contest>, userRegion: string, weights: ScoringWeights): number {
  let score = 0;

  if (contest.region === userRegion) {
    score += weights.localBonus;
  }

  if (contest.amoe) {
    score += weights.amoeBonus;
  }

  if ((contest.valueEstimate ?? 0) >= 500) {
    score += weights.highValueBonus;
  }

  if (contest.competitionLevel === "low") {
    score += weights.lowCompetitionBonus;
  } else if (contest.competitionLevel === "high") {
    score -= 1.0;
  }

  if (contest.effortLevel === "high") {
    score += weights.effortPenalty;
  }

  return score;
}
