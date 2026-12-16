import {
  resolveEffectiveRates,
  type ModelWithPricing,
} from "@/lib/catalog/pricing";
import type { WorkloadLineInput } from "@/lib/schemas/workload";

export interface BaselineCostBreakdown {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly inputCostUsd: number;
  readonly outputCostUsd: number;
  readonly totalUsd: number;
  readonly conditionWarning: string | null;
}

export function roundUsd(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function calculateBaselineBreakdown(
  line: Pick<
    WorkloadLineInput,
    "monthlyRequests" | "avgInputTokens" | "avgOutputTokens"
  >,
  modelWithPricing: ModelWithPricing,
): BaselineCostBreakdown {
  const safeRequests = Math.max(0, line.monthlyRequests);
  const safeInput = Math.max(0, line.avgInputTokens);
  const safeOutput = Math.max(0, line.avgOutputTokens);

  const inputTokens = safeRequests * safeInput;
  const outputTokens = safeRequests * safeOutput;

  const rates = resolveEffectiveRates(
    modelWithPricing.pricing,
    safeInput,
    modelWithPricing.model.displayName,
  );

  const inputCostUsd = Math.max(
    0,
    (inputTokens / 1_000_000) * rates.inputPer1mUsd,
  );
  const outputCostUsd = Math.max(
    0,
    (outputTokens / 1_000_000) * rates.outputPer1mUsd,
  );

  return {
    inputTokens,
    outputTokens,
    inputCostUsd,
    outputCostUsd,
    totalUsd: Math.max(0, inputCostUsd + outputCostUsd),
    conditionWarning: rates.conditionWarning,
  };
}

export function calculateBaselineMonthlyCostUsd(
  line: Pick<
    WorkloadLineInput,
    "monthlyRequests" | "avgInputTokens" | "avgOutputTokens"
  >,
  modelWithPricing: ModelWithPricing,
): number {
  return calculateBaselineBreakdown(line, modelWithPricing).totalUsd;
}
