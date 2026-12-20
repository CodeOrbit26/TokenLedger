import { z } from "zod";
import {
  MODEL_TIER_CLASS_VALUES,
  MODALITY_VALUES,
  PROVIDER_VALUES,
  type InferenceRegion,
  type ModelModality,
  type ModelTierClass,
  type ProviderId,
} from "@/lib/schemas/workload-constants";

export type ModelAvailabilityStatus =
  | "available"
  | "unavailable"
  | "preview"
  | "deprecated";

export interface PricingProvider {
  readonly id: ProviderId;
  readonly displayName: string;
  readonly shortTag: string;
  readonly summary: string;
  readonly billingStructureNote: string;
  readonly officialPricingUrl: string;
  readonly supportsPromptCaching: boolean;
  readonly supportsBatchApi: boolean;
  readonly supportsRegionalPricing: boolean;
  readonly usageApiSupport: "api_supported" | "csv_export_only" | "none";
  readonly usageApiDocsUrl: string | null;
}

export interface PricingSource {
  readonly sourceId: string;
  readonly providerId: ProviderId;
  readonly title: string;
  readonly officialUrl: string;
  readonly verificationMethod: "official_docs_verified" | "controlled_ingestion";
  readonly lastCheckedAt: string;
  readonly notes: string;
}

export interface PricingModel {
  readonly providerId: ProviderId;
  readonly provider: ProviderId;
  readonly modelId: string;
  readonly modelSlug: string;
  readonly officialModelName: string;
  readonly displayName: string;
  readonly modelFamily: string;
  readonly tierClass: ModelTierClass;
  readonly isOpenWeight: boolean;
  readonly hostedBy: string | null;
  readonly contextWindowTokens: number;
  readonly maxOutputTokens: number | null;
  readonly modalities: readonly ModelModality[];
  readonly supportsToolCalling: boolean;
  readonly supportsStructuredOutput: boolean;
  readonly supportsPromptCaching: boolean;
  readonly supportsBatchApi: boolean;
  readonly availability: ModelAvailabilityStatus;
  /** Published or benchmarked TTFT/response ms when verified; null when unverified (never guessed). */
  readonly measuredLatencyMs: number | null;
  /** Published throughput tokens/sec when verified; null when unverified. */
  readonly measuredThroughputTps: number | null;
  readonly notes: string;
  readonly deprecationNotice?: string;
  readonly shutdownDate?: string;
}

export interface RegionalMultiplierRule {
  readonly region?: InferenceRegion;
  readonly label: string;
  readonly multiplier: number | null;
  readonly availability: "available" | "unavailable";
  readonly note: string;
}

export interface PricingSnapshot {
  readonly snapshotId: string;
  readonly pricingVersion: string;
  readonly modelSlug: string;
  readonly providerId: ProviderId;
  readonly pricingUnit: "per_1m_tokens";
  readonly currency: "USD";
  readonly availability: "available" | "unavailable" | "deprecated";
  /** Null distinguishes unverified/unavailable pricing cleanly from zero-cost endpoints. */
  readonly inputPer1mUsd: number | null;
  readonly outputPer1mUsd: number | null;
  readonly cachedInputReadPer1mUsd: number | null;
  readonly cachedInputWritePer1mUsd: number | null;
  readonly cacheMinPrefixTokens: number | null;
  readonly cacheLifetimeDescription: string | null;
  readonly batchInputPer1mUsd: number | null;
  readonly batchOutputPer1mUsd: number | null;
  readonly batchDiscountRate: number;
  readonly batchConditions: string | null;
  /** Optional time-window discounted pricing (e.g., DeepSeek Off-Peak UTC). */
  readonly offPeakInputPer1mUsd?: number | null;
  readonly offPeakOutputPer1mUsd?: number | null;
  readonly offPeakCachedReadPer1mUsd?: number | null;
  readonly offPeakScheduleNote?: string | null;
  readonly longContextThresholdTokens?: number;
  readonly longContextMultiplier?: number;
  /** Optional output-only multiplier above threshold when different from input (e.g. OpenAI GPT-6: 2x in, 1.5x out). */
  readonly longContextOutputMultiplier?: number;
  /** True when provider prohibits combining prompt caching and async batch inference (e.g. AWS Bedrock Nova). */
  readonly cacheIncompatibleWithBatch?: boolean;
  readonly regionalMultipliers?: Readonly<Partial<Record<InferenceRegion, RegionalMultiplierRule>>>;
  readonly pricingConditions: string;
  readonly effectiveDate: string;
  readonly lastVerifiedAt: string;
  readonly checkedOn: string;
  readonly sourceId: string;
  readonly sourceUrl: string;
}

export interface PricingChangeLog {
  readonly changeId: string;
  readonly snapshotId: string;
  readonly previousSnapshotId: string | null;
  readonly modelSlug: string;
  readonly providerId: ProviderId;
  readonly changeType: "added" | "price_updated" | "availability_updated";
  readonly fieldChanged: string;
  readonly previousValue: string | null;
  readonly newValue: string | null;
  readonly effectiveDate: string;
  readonly recordedAt: string;
  readonly sourceUrl: string;
  readonly reason: string;
}

export const PricingSnapshotValidationSchema = z.object({
  snapshotId: z.string().min(4),
  pricingVersion: z.string().min(4),
  modelSlug: z.string().min(2),
  providerId: z.enum(PROVIDER_VALUES),
  pricingUnit: z.literal("per_1m_tokens"),
  currency: z.literal("USD"),
  availability: z.enum(["available", "unavailable", "deprecated"]),
  inputPer1mUsd: z.number().nonnegative().nullable(),
  outputPer1mUsd: z.number().nonnegative().nullable(),
  cachedInputReadPer1mUsd: z.number().nonnegative().nullable(),
  cachedInputWritePer1mUsd: z.number().nonnegative().nullable(),
  cacheMinPrefixTokens: z.number().int().nonnegative().nullable(),
  batchInputPer1mUsd: z.number().nonnegative().nullable(),
  batchOutputPer1mUsd: z.number().nonnegative().nullable(),
  batchDiscountRate: z.number().min(0).max(0.95),
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  lastVerifiedAt: z.string().min(10),
  sourceId: z.string().min(2),
  sourceUrl: z.string().url(),
});

export const PricingModelValidationSchema = z.object({
  providerId: z.enum(PROVIDER_VALUES),
  modelId: z.string().min(2),
  modelSlug: z.string().min(2),
  officialModelName: z.string().min(2),
  modelFamily: z.string().min(2),
  tierClass: z.enum(MODEL_TIER_CLASS_VALUES),
  contextWindowTokens: z.number().int().positive(),
  modalities: z.array(z.enum(MODALITY_VALUES)).min(1),
  availability: z.enum(["available", "unavailable", "preview", "deprecated"]),
});
