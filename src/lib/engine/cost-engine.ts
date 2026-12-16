import type { ModelWithPricing } from "@/lib/catalog/pricing";
import {
  calculateBaselineBreakdown,
  calculateBaselineMonthlyCostUsd,
  roundUsd,
} from "@/lib/engine/baseline";
import {
  CACHE_HIT_RATIO,
  CACHE_WRITE_RATIO,
  evaluateBatchLever,
  evaluatePromptCachingLever,
} from "@/lib/engine/levers";
import type { WorkloadLineInput } from "@/lib/schemas/workload";

export {
  CACHE_HIT_RATIO,
  CACHE_WRITE_RATIO,
  calculateBaselineBreakdown,
  calculateBaselineMonthlyCostUsd,
  roundUsd,
};

export function calculatePromptCachingSavingsUsd(
  line: Pick<
    WorkloadLineInput,
    "monthlyRequests" | "avgInputTokens" | "repeatedPrefixShare"
  >,
  target: ModelWithPricing,
): number {
  return evaluatePromptCachingLever(line, target).savingsUsd;
}

export function calculateBatchSavingsUsd(
  postCacheMonthlyUsd: number,
  line: Pick<WorkloadLineInput, "batchEligibleShare">,
  target: ModelWithPricing,
): number {
  return evaluateBatchLever(postCacheMonthlyUsd, line, target).savingsUsd;
}
