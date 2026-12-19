import type { ModelWithPricing } from "@/lib/catalog/pricing";
import {
  getQualityTierPlacement,
  isModelSupportedForTask,
  meetsQualityRequirement,
  type QualityTierPlacement,
} from "@/lib/catalog/quality-tiers";
import { calculateBaselineBreakdown } from "@/lib/engine/baseline";
import {
  evaluateBatchLever,
  evaluatePromptCachingLever,
  evaluateWorkloadDistributionLever,
} from "@/lib/engine/levers";
import type { RankingObjective } from "@/lib/schemas/workload-constants";
import type { WorkloadLineInput } from "@/lib/schemas/workload";

export interface EvaluatedCandidate {
  readonly candidate: ModelWithPricing;
  readonly placement: QualityTierPlacement;
  readonly baseCostUsd: number;
  readonly netEffectiveCostUsd: number;
}

const TIER_RANK_PRIORITY = {
  frontier: 1,
  strong: 2,
  efficient: 3,
  unverified: 4,
} as const;

export function findEligibleModelCandidates(
  line: WorkloadLineInput,
  allModels: readonly ModelWithPricing[],
  rankingObjective: RankingObjective = "best_cost_quality",
): {
  candidates: EvaluatedCandidate[];
  warnings: string[];
} {
  const requiredContext = Math.max(
    line.avgInputTokens + line.avgOutputTokens,
    line.minContextTokens ?? 0,
  );
  const warnings: string[] = [];
  let unavailableCount = 0;
  let contextExcludedCount = 0;
  let capabilityExcludedCount = 0;
  let latencyExcludedCount = 0;
  let regionExcludedCount = 0;

  const candidates: EvaluatedCandidate[] = [];

  for (const candidate of allModels) {
    if (
      candidate.model.availability !== "available" ||
      candidate.pricing.availability !== "available"
    ) {
      unavailableCount += 1;
      continue;
    }

    if (
      rankingObjective === "keep_current_provider" &&
      candidate.model.providerId !== line.provider
    ) {
      continue;
    }

    if (candidate.model.contextWindowTokens < requiredContext) {
      contextExcludedCount += 1;
      continue;
    }

    if (
      line.region &&
      line.region !== "global" &&
      candidate.pricing.regionalMultipliers?.[line.region]?.availability ===
        "unavailable"
    ) {
      regionExcludedCount += 1;
      continue;
    }

    if (line.requiredModalities && line.requiredModalities.length > 0) {
      const hasAllModalities = line.requiredModalities.every((mod) =>
        candidate.model.modalities.includes(mod),
      );
      if (!hasAllModalities) {
        capabilityExcludedCount += 1;
        continue;
      }
    }

    if (line.requireToolCalling && !candidate.model.supportsToolCalling) {
      capabilityExcludedCount += 1;
      continue;
    }

    if (
      line.requireStructuredOutput &&
      !candidate.model.supportsStructuredOutput
    ) {
      capabilityExcludedCount += 1;
      continue;
    }

    if (line.latencySlaMs != null) {
      if (
        candidate.model.measuredLatencyMs === null ||
        candidate.model.measuredLatencyMs > line.latencySlaMs
      ) {
        latencyExcludedCount += 1;
        continue;
      }
    }

    if (!isModelSupportedForTask(candidate.model.modelSlug, line.taskType)) {
      continue;
    }

    const placement = getQualityTierPlacement(
      candidate.model.modelSlug,
      line.taskType,
    );
    if (!placement) continue;

    if (
      !meetsQualityRequirement(
        placement.qualityTier,
        line.qualityRequirement,
        line.taskType,
        candidate.model.modelSlug,
      )
    ) {
      continue;
    }

    const baseline = calculateBaselineBreakdown(line, candidate);
    const cacheEval = evaluatePromptCachingLever(line, candidate);
    const afterCache = Math.max(0, baseline.totalUsd - cacheEval.savingsUsd);
    const batchEval = evaluateBatchLever(afterCache, line, candidate);
    const afterBatch = Math.max(0, afterCache - batchEval.savingsUsd);
    const distEval = evaluateWorkloadDistributionLever(
      afterBatch,
      candidate,
      line,
    );
    const netEffectiveCostUsd = Math.max(0, afterBatch - distEval.savingsUsd);

    candidates.push({
      candidate,
      placement,
      baseCostUsd: baseline.totalUsd,
      netEffectiveCostUsd,
    });
  }

  if (unavailableCount > 0) {
    warnings.push(
      `${unavailableCount} catalog model(s) had unavailable pricing and were excluded without fabricated estimates.`,
    );
  }
  if (contextExcludedCount > 0) {
    warnings.push(
      `${contextExcludedCount} smaller-context model(s) were excluded because required tokens (${requiredContext.toLocaleString("en-US")}) exceed their context window.`,
    );
  }
  if (capabilityExcludedCount > 0) {
    warnings.push(
      `${capabilityExcludedCount} model(s) were excluded due to missing modality, tool calling, or structured JSON requirements.`,
    );
  }
  if (latencyExcludedCount > 0) {
    warnings.push(
      `${latencyExcludedCount} model(s) were excluded by your ${line.latencySlaMs}ms latency SLA or lack of verified latency benchmarks.`,
    );
  }
  if (regionExcludedCount > 0) {
    warnings.push(
      `${regionExcludedCount} model(s) are unavailable in your selected "${line.region}" region.`,
    );
  }
  if (
    rankingObjective === "lowest_latency" &&
    candidates.length > 0 &&
    candidates.every((c) => c.candidate.model.measuredLatencyMs === null)
  ) {
    warnings.push(
      "Verified TTFT latency benchmarks are currently unpopulated in the public catalog; lowest_latency ranking fell back to net effective monthly spend without fabricating latency figures.",
    );
  }

  candidates.sort((a, b) => {
    if (rankingObjective === "lowest_latency") {
      const latA = a.candidate.model.measuredLatencyMs ?? Number.POSITIVE_INFINITY;
      const latB = b.candidate.model.measuredLatencyMs ?? Number.POSITIVE_INFINITY;
      if (latA !== latB) return latA - latB;
      return a.netEffectiveCostUsd - b.netEffectiveCostUsd;
    }

    if (
      rankingObjective === "cheapest_compatible" ||
      rankingObjective === "keep_current_provider"
    ) {
      return a.netEffectiveCostUsd - b.netEffectiveCostUsd;
    }

    // "best_cost_quality": primarily cost-driven, preferring higher verified tier when prices are within 5%
    const maxBase = Math.max(a.baseCostUsd, b.baseCostUsd, 0.0001);
    const diffRatio = Math.abs(a.baseCostUsd - b.baseCostUsd) / maxBase;
    if (diffRatio <= 0.05) {
      const tierDiff =
        TIER_RANK_PRIORITY[a.placement.qualityTier] -
        TIER_RANK_PRIORITY[b.placement.qualityTier];
      if (tierDiff !== 0) return tierDiff;
    }
    return a.baseCostUsd - b.baseCostUsd;
  });

  return { candidates, warnings };
}
