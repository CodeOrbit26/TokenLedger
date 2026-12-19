import {
  resolveEffectiveRates,
  type ModelWithPricing,
} from "@/lib/catalog/pricing";
import { getQualityTierPlacement } from "@/lib/catalog/quality-tiers";
import { roundUsd } from "@/lib/engine/baseline";
import type { EvaluatedCandidate } from "@/lib/engine/eligibility";
import type { ModelAlternative } from "@/lib/schemas/report";
import {
  TASK_TYPE_LABELS,
  type InferenceRegion,
  type QualityTier,
  type RankingObjective,
  type TaskType,
} from "@/lib/schemas/workload-constants";

function buildTradeoffNote(
  candidate: ModelWithPricing,
  current: ModelWithPricing,
  taskType: TaskType,
  qualityTier: QualityTier,
  knownLimitations?: string,
): string {
  if (candidate.model.modelSlug === current.model.modelSlug) {
    return `Current model baseline (${qualityTier} tier for ${TASK_TYPE_LABELS[taskType]}).`;
  }
  const placement = getQualityTierPlacement(
    candidate.model.modelSlug,
    taskType,
  );
  const hostingNote = candidate.model.isOpenWeight
    ? `Open-weight model hosted on ${candidate.model.hostedBy ?? "managed infrastructure"}.`
    : "Managed proprietary API.";
  const limitation = knownLimitations ? ` Watchout: ${knownLimitations}` : "";
  return placement
    ? `${placement.rationale} ${hostingNote}${limitation}`
    : `${qualityTier} tier candidate. ${hostingNote}${limitation}`;
}

function buildRecommendationExplanation(params: {
  rank: number;
  candidate: ModelWithPricing;
  current: ModelWithPricing;
  netMonthlyUsd: number;
  currentMonthlyRaw: number;
  qualityTier: QualityTier;
  taskType: TaskType;
  rankingObjective: RankingObjective;
}): string {
  const {
    rank,
    candidate,
    current,
    netMonthlyUsd,
    currentMonthlyRaw,
    qualityTier,
    taskType,
    rankingObjective,
  } = params;
  const savings = Math.max(0, roundUsd(currentMonthlyRaw - netMonthlyUsd));
  if (candidate.model.modelSlug === current.model.modelSlug) {
    return `Retaining ${candidate.model.displayName} preserves current behavior (${qualityTier} tier) at $${roundUsd(netMonthlyUsd).toFixed(2)}/mo after applicable tuning.`;
  }
  const rankPrefix =
    rank === 0
      ? rankingObjective === "lowest_latency"
        ? "Fastest latency-verified option"
        : rankingObjective === "best_cost_quality"
          ? "Top cost/quality fit"
          : "Lowest-cost eligible option"
      : `Alternative #${rank + 1}`;
  return `${rankPrefix} for ${TASK_TYPE_LABELS[taskType]} (${qualityTier} tier), saving $${savings.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/mo vs. ${current.model.displayName}.`;
}

export function buildTopThreeOptions(params: {
  candidates: EvaluatedCandidate[];
  current: ModelWithPricing;
  currentMonthlyRaw: number;
  postOptimizationRaw: number;
  targetPlacement: EvaluatedCandidate["placement"];
  taskType: TaskType;
  avgInputTokens?: number;
  region?: InferenceRegion;
  offPeakShare?: number;
  rankingObjective?: RankingObjective;
}): ModelAlternative[] {
  const {
    candidates,
    current,
    currentMonthlyRaw,
    postOptimizationRaw,
    targetPlacement,
    taskType,
    avgInputTokens = 1000,
    region = "global",
    offPeakShare = 0,
    rankingObjective = "best_cost_quality",
  } = params;

  const sorted = [...candidates];
  if (rankingObjective === "cheapest_compatible" || rankingObjective === "keep_current_provider") {
    sorted.sort((a, b) => a.netEffectiveCostUsd - b.netEffectiveCostUsd);
  }
  const ranked = sorted.slice(0, 3);

  const selected =
    ranked.length > 0
      ? ranked
      : [
          {
            candidate: current,
            baseCostUsd: currentMonthlyRaw,
            netEffectiveCostUsd: postOptimizationRaw,
            placement: targetPlacement,
          },
        ];

  return selected.map((entry, idx) => {
    const rates = resolveEffectiveRates(
      entry.candidate.pricing,
      avgInputTokens,
      entry.candidate.model.displayName,
      { region, offPeakShare },
    );
    return {
      provider: entry.candidate.model.provider,
      modelSlug: entry.candidate.model.modelSlug,
      displayName: entry.candidate.model.displayName,
      qualityTier: entry.placement.qualityTier,
      inputPer1mUsd: rates.inputPer1mUsd,
      outputPer1mUsd: rates.outputPer1mUsd,
      projectedMonthlyUsd: roundUsd(entry.netEffectiveCostUsd),
      monthlySavingsUsd: roundUsd(currentMonthlyRaw - entry.netEffectiveCostUsd),
      tradeoffNote: buildTradeoffNote(
        entry.candidate,
        current,
        taskType,
        entry.placement.qualityTier,
        entry.placement.knownLimitations,
      ),
      recommendationExplanation: buildRecommendationExplanation({
        rank: idx,
        candidate: entry.candidate,
        current,
        netMonthlyUsd: entry.netEffectiveCostUsd,
        currentMonthlyRaw,
        qualityTier: entry.placement.qualityTier,
        taskType,
        rankingObjective,
      }),
      benchmarkSourceName: entry.placement.benchmarkSourceName,
      benchmarkSourceUrl: entry.placement.benchmarkSourceUrl,
    };
  });
}
