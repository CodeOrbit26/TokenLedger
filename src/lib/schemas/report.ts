import { z } from "zod";
import { WorkloadLineSchema } from "@/lib/schemas/workload";
import {
  PROVIDER_VALUES,
  TASK_TYPE_VALUES,
} from "@/lib/schemas/workload-constants";

export const LeverBreakdownSchema = z.object({
  modelDowngradeUsd: z.number().nonnegative(),
  promptCachingUsd: z.number().nonnegative(),
  batchPricingUsd: z.number().nonnegative(),
  routingUsd: z.number().nonnegative(),
  meterlineCommittedUsd: z.number().nonnegative(),
});

export type LeverBreakdown = z.infer<typeof LeverBreakdownSchema>;

export const StageCostsSchema = z.object({
  baselineUsd: z.number().nonnegative(),
  afterDowngradeUsd: z.number().nonnegative(),
  afterCachingUsd: z.number().nonnegative(),
  afterBatchUsd: z.number().nonnegative(),
  afterRoutingUsd: z.number().nonnegative(),
  afterMeterlineUsd: z.number().nonnegative(),
});

export type StageCosts = z.infer<typeof StageCostsSchema>;

export const ModelAlternativeSchema = z.object({
  provider: z.enum(PROVIDER_VALUES),
  modelSlug: z.string(),
  displayName: z.string(),
  qualityTier: z.enum(["frontier", "strong", "efficient"]),
  inputPer1mUsd: z.number().nonnegative().default(0),
  outputPer1mUsd: z.number().nonnegative().default(0),
  projectedMonthlyUsd: z.number().nonnegative(),
  monthlySavingsUsd: z.number(),
  tradeoffNote: z.string(),
  recommendationExplanation: z.string().default(""),
  benchmarkSourceName: z.string(),
  benchmarkSourceUrl: z.string().url(),
});

export type ModelAlternative = z.infer<typeof ModelAlternativeSchema>;

export const LineRecommendationSchema = z.object({
  lineLabel: z.string(),
  taskType: z.enum(TASK_TYPE_VALUES),
  currentProvider: z.enum(PROVIDER_VALUES),
  currentModelSlug: z.string(),
  currentModelName: z.string(),
  currentMonthlyUsd: z.number().nonnegative(),
  recommendedProvider: z.enum(PROVIDER_VALUES),
  recommendedModelSlug: z.string(),
  recommendedModelName: z.string(),
  recommendedQualityTier: z.enum(["frontier", "strong", "efficient"]),
  postOptimizationMonthlyUsd: z.number().nonnegative(),
  monthlySavingsUsd: z.number().nonnegative(),
  savingsPercentage: z.number().min(0).max(100),
  meterlineMonthlyUsd: z.number().nonnegative(),
  levers: LeverBreakdownSchema,
  stageCosts: StageCostsSchema,
  oneSentenceReason: z.string(),
  routingNote: z.string().nullable(),
  warnings: z.array(z.string()),
  topThreeOptions: z.array(ModelAlternativeSchema).min(1).max(3),
});

export type LineRecommendation = z.infer<typeof LineRecommendationSchema>;

export const ProvenanceSummarySchema = z.object({
  explicitCount: z.number().int().nonnegative(),
  inferredCount: z.number().int().nonnegative(),
  missingCount: z.number().int().nonnegative(),
  explicitItems: z.array(z.string()),
  inferredItems: z.array(z.string()),
});

export type ProvenanceSummary = z.infer<typeof ProvenanceSummarySchema>;

export const OptimizationReportSchema = z.object({
  publicId: z.string(),
  reportTitle: z.string().default("LLM Workload Cost Audit"),
  createdAt: z.string(),
  calculatedAt: z.string(),
  calculationVersion: z.string().default("engine-v3.0"),
  pricingSnapshotDate: z.string(),
  pricingVersion: z.string(),
  currency: z.literal("USD"),
  intakeMode: z.enum(["manual", "plain_english"]),
  currentMonthlyUsd: z.number().nonnegative(),
  optimizedMonthlyUsd: z.number().nonnegative(),
  monthlySavingsUsd: z.number().nonnegative(),
  annualSavingsUsd: z.number().nonnegative(),
  savingsPercentage: z.number().min(0).max(100),
  meterlineMonthlyUsd: z.number().nonnegative(),
  meterlineAdditionalMonthlySavingsUsd: z.number().nonnegative(),
  meterlineAnnualSavingsUsd: z.number().nonnegative(),
  savingsBand: z.enum(["high", "standard", "minimal"]),
  leverBreakdown: LeverBreakdownSchema,
  stageCosts: StageCostsSchema,
  assumptions: z.array(z.string()),
  warnings: z.array(z.string()),
  provenanceSummary: ProvenanceSummarySchema.optional(),
  inputLines: z.array(WorkloadLineSchema).optional(),
  lines: z.array(LineRecommendationSchema),
  storageBackend: z.enum(["supabase", "local_dev_fallback"]),
});

export type OptimizationReport = z.infer<typeof OptimizationReportSchema>;
