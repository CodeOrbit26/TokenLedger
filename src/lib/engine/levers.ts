import {
  resolveEffectiveRates,
  type ModelWithPricing,
} from "@/lib/catalog/pricing";
import {
  getQualityTierPlacement,
  isModelSupportedForTask,
} from "@/lib/catalog/quality-tiers";
import { calculateBaselineBreakdown } from "@/lib/engine/baseline";
import type {
  InferenceRegion,
  TaskType,
} from "@/lib/schemas/workload-constants";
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
 * Evaluates input token reduction (prompt trimming / RAG chunk pruning) strictly on input cost share.
 */
export function evaluateTokenReductionLever(
  postDowngradeMonthlyUsd: number,
  target: ModelWithPricing,
  line: Pick<
    WorkloadLineInput,
    "monthlyRequests" | "avgInputTokens" | "avgOutputTokens"
  > & { tokenReductionShare?: number; region?: InferenceRegion },
): LeverEvaluation {
  const reductionShare = line.tokenReductionShare ?? 0;
  if (reductionShare <= 0 || postDowngradeMonthlyUsd <= 0) {
    return { savingsUsd: 0, warning: null };
  }

  const base = calculateBaselineBreakdown(line, target);
  if (base.totalUsd <= 0) return { savingsUsd: 0, warning: null };
  const inputShareOfSpend = base.inputCostUsd / base.totalUsd;
  const savingsUsd = Math.max(
    0,
    postDowngradeMonthlyUsd * inputShareOfSpend * Math.min(0.6, reductionShare),
  );
  return { savingsUsd, warning: null };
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
  > & { region?: InferenceRegion; tokenReductionShare?: number },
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

  const effectiveInputTokens =
    line.avgInputTokens * (1 - Math.min(0.6, line.tokenReductionShare ?? 0));
  const repeatedPrefixTokensPerReq =
    effectiveInputTokens * line.repeatedPrefixShare;
  const minTokens = target.pricing.cacheMinPrefixTokens ?? 0;

  if (minTokens > 0 && repeatedPrefixTokensPerReq < minTokens) {
    return {
      savingsUsd: 0,
      warning: `Repeated prefix (~${Math.round(repeatedPrefixTokensPerReq).toLocaleString("en-US")} tokens/req) is below ${target.model.displayName}'s ${minTokens.toLocaleString("en-US")}-token prompt-caching minimum; caching savings set to $0.`,
    };
  }

  const rates = resolveEffectiveRates(
    target.pricing,
    effectiveInputTokens,
    target.model.displayName,
    { region: line.region },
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
 * Evaluates output length optimization strictly on remaining output spend.
 * When exactRemainingOutputUsd is supplied (after input-only reduction/caching),
 * it computes savings directly against untouched output spend bounded by remainingUsd.
 */
export function evaluateOutputOptimizationLever(
  remainingUsd: number,
  target: ModelWithPricing,
  line: Pick<
    WorkloadLineInput,
    "monthlyRequests" | "avgInputTokens" | "avgOutputTokens"
  > & { outputReductionShare?: number; region?: InferenceRegion },
  exactRemainingOutputUsd?: number,
): LeverEvaluation {
  const reductionShare = line.outputReductionShare ?? 0;
  if (reductionShare <= 0 || remainingUsd <= 0 || line.avgOutputTokens <= 0) {
    return { savingsUsd: 0, warning: null };
  }

  const clampedShare = Math.min(0.6, reductionShare);
  if (exactRemainingOutputUsd !== undefined) {
    const eligibleOutputUsd = Math.max(
      0,
      Math.min(remainingUsd, exactRemainingOutputUsd),
    );
    return { savingsUsd: eligibleOutputUsd * clampedShare, warning: null };
  }

  const base = calculateBaselineBreakdown(line, target);
  if (base.totalUsd <= 0) return { savingsUsd: 0, warning: null };
  const outputShareOfSpend = base.outputCostUsd / base.totalUsd;
  const savingsUsd = Math.max(
    0,
    remainingUsd * outputShareOfSpend * clampedShare,
  );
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
 * Evaluates time-window / off-peak workload distribution (e.g., DeepSeek Off-Peak UTC)
 * strictly without double-counting with 24h Batch API traffic.
 */
export function evaluateWorkloadDistributionLever(
  remainingAfterBatchUsd: number,
  target: ModelWithPricing,
  line: Pick<
    WorkloadLineInput,
    "monthlyRequests" | "avgInputTokens" | "avgOutputTokens"
  > & { offPeakShare?: number; region?: InferenceRegion },
): LeverEvaluation {
  const offPeakShare = Math.min(1, Math.max(0, line.offPeakShare ?? 0));
  if (offPeakShare <= 0 || remainingAfterBatchUsd <= 0) {
    return { savingsUsd: 0, warning: null };
  }

  if (
    target.pricing.offPeakInputPer1mUsd == null ||
    target.pricing.offPeakOutputPer1mUsd == null
  ) {
    return {
      savingsUsd: 0,
      warning: `${target.model.displayName} uses flat 24/7 token pricing without off-peak window discounts; distribution savings set to $0.`,
    };
  }

  const peakBase = calculateBaselineBreakdown(line, target, {
    region: line.region,
    offPeakShare: 0,
  }).totalUsd;
  const offPeakBase = calculateBaselineBreakdown(line, target, {
    region: line.region,
    offPeakShare,
  }).totalUsd;

  if (peakBase <= 0 || offPeakBase >= peakBase) {
    return { savingsUsd: 0, warning: null };
  }

  const fractionalDrop = Math.max(0, (peakBase - offPeakBase) / peakBase);
  return {
    savingsUsd: Math.max(0, remainingAfterBatchUsd * fractionalDrop),
    warning: null,
  };
}

/**
 * Evaluates conservative 30% easy-request routing on remaining post-batch/distribution spend.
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

  const requiredContext = Math.max(
    line.avgInputTokens + line.avgOutputTokens,
    line.minContextTokens ?? 0,
  );
  const compactCandidate = allModels
    .filter((m) => {
      if (
        m.model.availability !== "available" ||
        m.pricing.availability !== "available" ||
        m.model.tierClass !== "smallest" ||
        m.model.contextWindowTokens < requiredContext ||
        (line.requireToolCalling && !m.model.supportsToolCalling) ||
        (line.requireStructuredOutput && !m.model.supportsStructuredOutput) ||
        !isModelSupportedForTask(m.model.modelSlug, line.taskType)
      ) {
        return false;
      }
      if (
        line.requiredModalities &&
        !line.requiredModalities.every((mod) =>
          m.model.modalities.includes(mod),
        )
      ) {
        return false;
      }
      const placement = getQualityTierPlacement(m.model.modelSlug, line.taskType);
      return Boolean(placement && placement.qualityTier !== "unverified");
    })
    .map((m) => ({
      item: m,
      baseCost: calculateBaselineBreakdown(line, m, { region: line.region })
        .totalUsd,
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
