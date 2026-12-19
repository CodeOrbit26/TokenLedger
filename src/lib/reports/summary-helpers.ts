import { getModelWithPricing, listAllModelsWithPricing } from "@/lib/catalog/pricing";
import { calculateBaselineMonthlyCostUsd } from "@/lib/engine/baseline";
import {
  PROVIDER_LABELS,
  PROVIDER_VALUES,
  type InferenceRegion,
  type ProviderId,
} from "@/lib/schemas/workload-constants";

export interface TelemetryLineInput {
  monthlyRequests: number | null;
  avgInputTokens: number | null;
  avgOutputTokens: number | null;
  modelSlug: string;
  region?: InferenceRegion;
  offPeakShare?: number;
}

export interface DraftTelemetrySummary {
  baselineUsd: number;
  totalRequests: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalTokens: number;
  per1kUsd: number;
}

export interface ProviderMatrixRow {
  provider: ProviderId;
  providerName: string;
  flagshipName: string;
  midTierName: string;
  smallestName: string;
  minInputUsd: number;
  maxOutputUsd: number;
  maxContextTokens: number;
  supportsCaching: boolean;
  cacheFloorTokens: number | null;
  supportsBatch: boolean;
  isOpenWeight: boolean;
  sourceUrl: string;
}

/**
 * Computes live baseline telemetry across currently valid draft workload lines
 * without invoking any LLM or backend API.
 */
export function computeDraftTelemetry(
  lines: ReadonlyArray<TelemetryLineInput>,
  lineValidityFlags?: ReadonlyArray<boolean>,
): DraftTelemetrySummary {
  let baselineUsd = 0;
  let totalRequests = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;

  lines.forEach((line, index) => {
    if (lineValidityFlags && !lineValidityFlags[index]) {
      return;
    }

    if (
      line.monthlyRequests === null ||
      line.avgInputTokens === null ||
      line.avgOutputTokens === null ||
      Number.isNaN(line.monthlyRequests) ||
      Number.isNaN(line.avgInputTokens) ||
      Number.isNaN(line.avgOutputTokens) ||
      line.monthlyRequests < 1 ||
      line.avgInputTokens < 1 ||
      line.avgOutputTokens < 0
    ) {
      return;
    }

    totalRequests += line.monthlyRequests;
    totalInputTokens += line.monthlyRequests * line.avgInputTokens;
    totalOutputTokens += line.monthlyRequests * line.avgOutputTokens;

    const model = getModelWithPricing(line.modelSlug);
    if (model) {
      baselineUsd += calculateBaselineMonthlyCostUsd(
        {
          monthlyRequests: line.monthlyRequests,
          avgInputTokens: line.avgInputTokens,
          avgOutputTokens: line.avgOutputTokens,
          region: line.region,
          offPeakShare: line.offPeakShare,
        },
        model,
      );
    }
  });

  const per1kUsd =
    totalRequests > 0 ? (baselineUsd / totalRequests) * 1000 : 0;

  return {
    baselineUsd,
    totalRequests,
    totalInputTokens,
    totalOutputTokens,
    totalTokens: totalInputTokens + totalOutputTokens,
    per1kUsd,
  };
}

/**
 * Builds the 6-provider verified catalog summary matrix directly from the pricing registry.
 */
export function buildProviderCoverageMatrix(): ProviderMatrixRow[] {
  const allModels = listAllModelsWithPricing();

  return PROVIDER_VALUES.map((provider) => {
    const entries = allModels.filter((m) => m.model.provider === provider);
    const flagship =
      entries.find((e) => e.model.tierClass === "flagship") ?? entries[0]!;
    const mid =
      entries.find((e) => e.model.tierClass === "mid_tier") ?? flagship;
    const compact =
      entries.find((e) => e.model.tierClass === "smallest") ?? mid;

    const availableRates = entries.filter(
      (
        e,
      ): e is typeof e & {
        pricing: { inputPer1mUsd: number; outputPer1mUsd: number };
      } =>
        e.pricing.inputPer1mUsd !== null && e.pricing.outputPer1mUsd !== null,
    );
    const minInputUsd =
      availableRates.length > 0
        ? Math.min(...availableRates.map((e) => e.pricing.inputPer1mUsd))
        : 0;
    const maxOutputUsd =
      availableRates.length > 0
        ? Math.max(...availableRates.map((e) => e.pricing.outputPer1mUsd))
        : 0;
    const maxContextTokens = Math.max(
      ...entries.map((e) => e.model.contextWindowTokens),
    );
    const cacheFloors = entries
      .map((e) => e.pricing.cacheMinPrefixTokens)
      .filter((v): v is number => v !== null && v > 0);

    return {
      provider,
      providerName: PROVIDER_LABELS[provider],
      flagshipName: flagship.model.displayName,
      midTierName: mid.model.displayName,
      smallestName: compact.model.displayName,
      minInputUsd,
      maxOutputUsd,
      maxContextTokens,
      supportsCaching: entries.some((e) => e.model.supportsPromptCaching),
      cacheFloorTokens:
        cacheFloors.length > 0 ? Math.min(...cacheFloors) : null,
      supportsBatch: entries.some((e) => e.model.supportsBatchApi),
      isOpenWeight: entries.every((e) => e.model.isOpenWeight),
      sourceUrl: flagship.pricing.sourceUrl,
    };
  });
}

/**
 * Formats per-request cost cleanly across micro-cent workloads through flagship calls.
 */
export function formatCostPerRequest(usd: number, requests: number): string {
  if (requests <= 0 || !Number.isFinite(usd) || usd < 0) {
    return "—";
  }
  const perReq = usd / requests;
  if (perReq === 0) return "$0.00";
  if (perReq < 0.001) return `$${perReq.toFixed(5)}`;
  if (perReq < 0.01) return `$${perReq.toFixed(4)}`;
  return `$${perReq.toFixed(3)}`;
}

/**
 * Formats USD axis ticks cleanly without collapsing low-spend ticks into repeated "$0" labels.
 */
export function formatAxisUsd(value: number): string {
  if (!Number.isFinite(value)) return "$0";
  const abs = Math.abs(value);
  if (abs === 0) return "$0";
  if (abs >= 1000) {
    return `$${Math.round(value).toLocaleString("en-US")}`;
  }
  if (abs >= 10) {
    return `$${Math.round(value)}`;
  }
  if (abs >= 1) {
    return `$${value.toFixed(1).replace(/\.0$/, "")}`;
  }
  return `$${value.toFixed(2)}`;
}
