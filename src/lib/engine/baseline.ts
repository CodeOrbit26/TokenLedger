import {
  resolveEffectiveRates,
  type ModelWithPricing,
} from "@/lib/catalog/pricing";
import type { InferenceRegion } from "@/lib/schemas/workload-constants";
import type { WorkloadLineInput } from "@/lib/schemas/workload";

export interface BaselineCostBreakdown {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly totalTokens: number;
  readonly effectiveInputRatePer1mUsd: number;
  readonly effectiveOutputRatePer1mUsd: number;
  readonly inputCostUsd: number;
  readonly outputCostUsd: number;
  readonly totalUsd: number;
  readonly costPerRequestUsd: number;
  readonly costPerMillionTokensUsd: number;
  readonly conditionWarning: string | null;
}

export function roundUsd(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function calculateBaselineBreakdown(
  line: Pick<
    WorkloadLineInput,
    "monthlyRequests" | "avgInputTokens" | "avgOutputTokens"
  > & { region?: InferenceRegion; offPeakShare?: number },
  modelWithPricing: ModelWithPricing,
  options?: { region?: InferenceRegion; offPeakShare?: number },
): BaselineCostBreakdown {
  const safeRequests = Math.max(0, line.monthlyRequests);
  const safeInput = Math.max(0, line.avgInputTokens);
  const safeOutput = Math.max(0, line.avgOutputTokens);

  const inputTokens = safeRequests * safeInput;
  const outputTokens = safeRequests * safeOutput;
  const totalTokens = inputTokens + outputTokens;

  const rates = resolveEffectiveRates(
    modelWithPricing.pricing,
    safeInput,
    modelWithPricing.model.displayName,
    {
      region: options?.region ?? line.region,
      // Baseline reflects unoptimized peak scheduling unless explicitly overridden by workloadDistribution lever
      offPeakShare: options?.offPeakShare ?? 0,
    },
  );

  const inputCostUsd = Math.max(
    0,
    (inputTokens / 1_000_000) * rates.inputPer1mUsd,
  );
  const outputCostUsd = Math.max(
    0,
    (outputTokens / 1_000_000) * rates.outputPer1mUsd,
  );
  const totalUsd = Math.max(0, inputCostUsd + outputCostUsd);

  return {
    inputTokens,
    outputTokens,
    totalTokens,
    effectiveInputRatePer1mUsd: rates.inputPer1mUsd,
    effectiveOutputRatePer1mUsd: rates.outputPer1mUsd,
    inputCostUsd,
    outputCostUsd,
    totalUsd,
    costPerRequestUsd: safeRequests > 0 ? totalUsd / safeRequests : 0,
    costPerMillionTokensUsd:
      totalTokens > 0 ? (totalUsd / totalTokens) * 1_000_000 : 0,
    conditionWarning: rates.conditionWarning,
  };
}

export function calculateBaselineMonthlyCostUsd(
  line: Pick<
    WorkloadLineInput,
    "monthlyRequests" | "avgInputTokens" | "avgOutputTokens"
  > & { region?: InferenceRegion; offPeakShare?: number },
  modelWithPricing: ModelWithPricing,
): number {
  return calculateBaselineBreakdown(line, modelWithPricing).totalUsd;
}
