import type { ModelWithPricing } from "@/lib/catalog/pricing";
import type { WorkloadLineInput } from "@/lib/schemas/workload";

export const CACHE_HIT_RATIO = 0.9;
export const CACHE_WRITE_RATIO = 0.1;

export function roundUsd(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function calculateBaselineMonthlyCostUsd(
  line: Pick<
    WorkloadLineInput,
    "monthlyRequests" | "avgInputTokens" | "avgOutputTokens"
  >,
  modelWithPricing: ModelWithPricing,
): number {
  const inputTokens = line.monthlyRequests * line.avgInputTokens;
  const outputTokens = line.monthlyRequests * line.avgOutputTokens;

  const inputUsd =
    (inputTokens / 1_000_000) * modelWithPricing.pricing.inputPer1mUsd;
  const outputUsd =
    (outputTokens / 1_000_000) * modelWithPricing.pricing.outputPer1mUsd;

  return Math.max(0, inputUsd + outputUsd);
}

/**
 * Calculates prompt-caching savings strictly for the selected target model.
 * Assumes 90% warm cache hits and 10% cache writes/refreshes across the repeated prefix.
 */
export function calculatePromptCachingSavingsUsd(
  line: Pick<
    WorkloadLineInput,
    "monthlyRequests" | "avgInputTokens" | "repeatedPrefixShare"
  >,
  target: ModelWithPricing,
): number {
  if (
    !target.model.supportsPromptCaching ||
    target.pricing.cachedInputReadPer1mUsd === null ||
    line.repeatedPrefixShare <= 0
  ) {
    return 0;
  }

  const repeatedPrefixTokens =
    line.monthlyRequests * line.avgInputTokens * line.repeatedPrefixShare;
  const standardPrefixCost =
    (repeatedPrefixTokens / 1_000_000) * target.pricing.inputPer1mUsd;

  const writeRate =
    target.pricing.cachedInputWritePer1mUsd ?? target.pricing.inputPer1mUsd;
  const effectiveCacheRate =
    CACHE_HIT_RATIO * target.pricing.cachedInputReadPer1mUsd +
    CACHE_WRITE_RATIO * writeRate;
  const cachedPrefixCost =
    (repeatedPrefixTokens / 1_000_000) * effectiveCacheRate;

  return Math.max(0, standardPrefixCost - cachedPrefixCost);
}

/**
 * Calculates batch pricing savings strictly on the post-cache remaining spend
 * so prompt-caching and batch discounts are never double-counted.
 */
export function calculateBatchSavingsUsd(
  postCacheMonthlyUsd: number,
  line: Pick<WorkloadLineInput, "batchEligibleShare">,
  target: ModelWithPricing,
): number {
  if (
    !target.model.supportsBatchApi ||
    target.pricing.batchDiscountRate <= 0 ||
    line.batchEligibleShare <= 0 ||
    postCacheMonthlyUsd <= 0
  ) {
    return 0;
  }

  return Math.max(
    0,
    postCacheMonthlyUsd *
      line.batchEligibleShare *
      target.pricing.batchDiscountRate,
  );
}
