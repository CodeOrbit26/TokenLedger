import type { ModelWithPricing } from "@/lib/catalog/pricing";
import { getQualityTierPlacement } from "@/lib/catalog/quality-tiers";
import { roundUsd } from "@/lib/engine/baseline";
import type { EvaluatedCandidate } from "@/lib/engine/eligibility";
import type { ModelAlternative } from "@/lib/schemas/report";
import {
  TASK_TYPE_LABELS,
  type TaskType,
} from "@/lib/schemas/workload-constants";

function buildTradeoffNote(
  candidate: ModelWithPricing,
  current: ModelWithPricing,
  taskType: TaskType,
  qualityTier: "frontier" | "strong" | "efficient",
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

export function buildTopThreeOptions(params: {
  candidates: EvaluatedCandidate[];
  current: ModelWithPricing;
  currentMonthlyRaw: number;
  postOptimizationRaw: number;
  targetPlacement: EvaluatedCandidate["placement"];
  taskType: TaskType;
}): ModelAlternative[] {
  const {
    candidates,
    current,
    currentMonthlyRaw,
    postOptimizationRaw,
    targetPlacement,
    taskType,
  } = params;

  const ranked = [...candidates]
    .sort((a, b) => a.netEffectiveCostUsd - b.netEffectiveCostUsd)
    .slice(0, 3);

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

  return selected.map((entry) => ({
    provider: entry.candidate.model.provider,
    modelSlug: entry.candidate.model.modelSlug,
    displayName: entry.candidate.model.displayName,
    qualityTier: entry.placement.qualityTier,
    projectedMonthlyUsd: roundUsd(entry.netEffectiveCostUsd),
    monthlySavingsUsd: roundUsd(currentMonthlyRaw - entry.netEffectiveCostUsd),
    tradeoffNote: buildTradeoffNote(
      entry.candidate,
      current,
      taskType,
      entry.placement.qualityTier,
      entry.placement.knownLimitations,
    ),
    benchmarkSourceName: entry.placement.benchmarkSourceName,
    benchmarkSourceUrl: entry.placement.benchmarkSourceUrl,
  }));
}
