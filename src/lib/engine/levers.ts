import {
  resolveEffectiveRates,
  type ModelWithPricing,
} from "@/lib/catalog/pricing";
import { isModelSupportedForTask } from "@/lib/catalog/quality-tiers";
import { calculateBaselineBreakdown } from "@/lib/engine/baseline";
import type { TaskType } from "@/lib/schemas/workload-constants";
import type { WorkloadLineInput } from "@/lib/schemas/workload";

export const CACHE_HIT_RATIO = 0.9;
export const CACHE_WRITE_RATIO = 0.1;
export const EASY_REQUEST_ROUTING_SHARE = 0.3;

const ROUTABLE_TASKS: ReadonlySet<TaskType> = new Set([
  "chat",
  "rag_qa",
  "code_generation",
  "agentic_multi_step",
]);

export interface LeverEvaluation {
  readonly savingsUsd: number;
  readonly warning: string | null;
}

/**
 * Evaluates prompt-caching savings strictly on the selected target model,
 * enforcing provider cache support, multi-request reuse (>= 2 calls), and
 * minimum prefix token thresholds.
 */
export function evaluatePromptCachingLever(
  line: Pick<
    WorkloadLineInput,
    "monthlyRequests" | "avgInputTokens" | "repeatedPrefixShare"
  >,
  target: ModelWithPricing,
): LeverEvaluation {
  if (line.repeatedPrefixShare <= 0) {
    return { savingsUsd: 0, warning: null };
  }

  if (
    !target.model.supportsPromptCaching ||
    target.pricing.cachedInputReadPer1mUsd === null
  ) {
    return {
      savingsUsd: 0,
      warning: `${target.model.displayName} does not publish prefix caching rates; no caching savings applied.`,
    };
  }

  if (line.monthlyRequests < 2) {
    return {
      savingsUsd: 0,
      warning:
        "Single-request workloads cannot achieve repeat cache hits; caching savings set to $0.",
    };
  }

  const repeatedPrefixTokensPerReq =
    line.avgInputTokens * line.repeatedPrefixShare;
  const minTokens = target.pricing.cacheMinPrefixTokens ?? 0;

  if (minTokens > 0 && repeatedPrefixTokensPerReq < minTokens) {
    return {
      savingsUsd: 0,
      warning: `Repeated prefix (~${Math.round(repeatedPrefixTokensPerReq).toLocaleString("en-US")} tokens/req) is below ${target.model.displayName}'s ${minTokens.toLocaleString("en-US")}-token prompt-caching minimum; caching savings set to $0.`,
    };
  }

  const rates = resolveEffectiveRates(
    target.pricing,
    line.avgInputTokens,
    target.model.displayName,
  );
  if (rates.cachedReadPer1mUsd === null) {
    return { savingsUsd: 0, warning: null };
  }

  const totalPrefixTokens = line.monthlyRequests * repeatedPrefixTokensPerReq;
  const standardPrefixCost = (totalPrefixTokens / 1_000_000) * rates.inputPer1mUsd;
  const writeRate = rates.cachedWritePer1mUsd ?? rates.inputPer1mUsd;
  const effectiveCacheRate =
    CACHE_HIT_RATIO * rates.cachedReadPer1mUsd + CACHE_WRITE_RATIO * writeRate;
  const cachedPrefixCost = (totalPrefixTokens / 1_000_000) * effectiveCacheRate;

  const savingsUsd = Math.max(0, standardPrefixCost - cachedPrefixCost);
  return { savingsUsd, warning: null };
}

/**
 * Evaluates 24h Batch API savings strictly on remaining post-cache spend.
 */
export function evaluateBatchLever(
  postCacheMonthlyUsd: number,
  line: Pick<WorkloadLineInput, "batchEligibleShare">,
  target: ModelWithPricing,
): LeverEvaluation {
  if (line.batchEligibleShare <= 0 || postCacheMonthlyUsd <= 0) {
    return { savingsUsd: 0, warning: null };
  }

  if (!target.model.supportsBatchApi || target.pricing.batchDiscountRate <= 0) {
    return {
      savingsUsd: 0,
      warning: `${target.model.displayName} does not offer a 24-hour Batch API discount; batch savings set to $0.`,
    };
  }

  const savingsUsd = Math.max(
    0,
    postCacheMonthlyUsd *
      line.batchEligibleShare *
      target.pricing.batchDiscountRate,
  );
  return { savingsUsd, warning: null };
}

/**
 * Evaluates conservative 30% easy-request routing on remaining post-batch spend.
 */
export function evaluateRoutingLever(params: {
  afterBatchMonthlyUsd: number;
  targetBaselineMonthlyUsd: number;
  target: ModelWithPricing;
  line: WorkloadLineInput;
  allModels: readonly ModelWithPricing[];
}): {
  savingsUsd: number;
  routingNote: string | null;
  warning: string | null;
} {
  const {
    afterBatchMonthlyUsd,
    targetBaselineMonthlyUsd,
    target,
    line,
    allModels,
  } = params;

  if (
    afterBatchMonthlyUsd <= 0 ||
    targetBaselineMonthlyUsd <= 0 ||
    line.qualityRequirement === "must_stay_frontier" ||
    target.model.tierClass === "smallest" ||
    !ROUTABLE_TASKS.has(line.taskType)
  ) {
    return { savingsUsd: 0, routingNote: null, warning: null };
  }

  const requiredContext = line.avgInputTokens + line.avgOutputTokens;
  const compactCandidate = allModels
    .filter(
      (m) =>
        m.model.availability === "available" &&
        m.pricing.availability === "available" &&
        m.model.tierClass === "smallest" &&
        m.model.contextWindowTokens >= requiredContext &&
        isModelSupportedForTask(m.model.modelSlug, line.taskType),
    )
    .map((m) => ({
      item: m,
      baseCost: calculateBaselineBreakdown(line, m).totalUsd,
    }))
    .sort((a, b) => a.baseCost - b.baseCost)[0];

  if (!compactCandidate || compactCandidate.baseCost >= targetBaselineMonthlyUsd) {
    return { savingsUsd: 0, routingNote: null, warning: null };
  }

  const compactRatio = Math.min(
    1,
    compactCandidate.baseCost / targetBaselineMonthlyUsd,
  );
  const savingsUsd = Math.max(
    0,
    afterBatchMonthlyUsd * EASY_REQUEST_ROUTING_SHARE * (1 - compactRatio),
  );

  if (savingsUsd <= 0.01) {
    return { savingsUsd: 0, routingNote: null, warning: null };
  }

  return {
    savingsUsd,
    routingNote: `Assumed 30% easy-request split (greetings, clarifications, simple lookups) routed to ${compactCandidate.item.model.displayName} while 70% stay on ${target.model.displayName}. Stated as a modeling assumption, not measured telemetry.`,
    warning: null,
  };
}

/**
 * Evaluates Meterline committed capacity scenario (flat 20% off remaining spend).
 */
export function evaluateCommittedCapacityLever(
  afterRoutingMonthlyUsd: number,
  discountRate: number,
): {
  discountUsd: number;
  netMonthlyUsd: number;
} {
  if (afterRoutingMonthlyUsd <= 0 || discountRate <= 0) {
    return {
      discountUsd: 0,
      netMonthlyUsd: Math.max(0, afterRoutingMonthlyUsd),
    };
  }
  const discountUsd = afterRoutingMonthlyUsd * discountRate;
  return {
    discountUsd,
    netMonthlyUsd: Math.max(0, afterRoutingMonthlyUsd - discountUsd),
  };
}
