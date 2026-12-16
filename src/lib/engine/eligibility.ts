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
} from "@/lib/engine/levers";
import type { WorkloadLineInput } from "@/lib/schemas/workload";

export interface EvaluatedCandidate {
  readonly candidate: ModelWithPricing;
  readonly placement: QualityTierPlacement;
  readonly baseCostUsd: number;
  readonly netEffectiveCostUsd: number;
}

export function findEligibleModelCandidates(
  line: WorkloadLineInput,
  allModels: readonly ModelWithPricing[],
): {
  candidates: EvaluatedCandidate[];
  warnings: string[];
} {
  const requiredContext = line.avgInputTokens + line.avgOutputTokens;
  const warnings: string[] = [];
  let unavailableCount = 0;
  let contextExcludedCount = 0;

  const candidates: EvaluatedCandidate[] = [];

  for (const candidate of allModels) {
    if (
      candidate.model.availability !== "available" ||
      candidate.pricing.availability !== "available"
    ) {
      unavailableCount += 1;
      continue;
    }

    if (candidate.model.contextWindowTokens < requiredContext) {
      contextExcludedCount += 1;
      continue;
    }

    if (!isModelSupportedForTask(candidate.model.modelSlug, line.taskType)) {
      continue;
    }

    // Off-Peak UTC DeepSeek rate only applies to predominantly async/schedulable traffic.
    if (
      candidate.model.modelSlug === "deepseek-flash-offpeak" &&
      line.batchEligibleShare < 0.8
    ) {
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
    const netEffectiveCostUsd = Math.max(0, afterCache - batchEval.savingsUsd);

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
      `${contextExcludedCount} smaller-context model(s) were excluded because total tokens (${requiredContext.toLocaleString("en-US")}) exceed their context window.`,
    );
  }

  candidates.sort((a, b) => a.baseCostUsd - b.baseCostUsd);

  return { candidates, warnings };
}
