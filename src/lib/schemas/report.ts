import { z } from "zod";
import { WorkloadLineSchema } from "@/lib/schemas/workload";
import {
  CURRENCY_VALUES,
  INTAKE_MODE_VALUES,
  PROVIDER_VALUES,
  QUALITY_TIER_VALUES,
  RANKING_OBJECTIVE_VALUES,
  REGION_VALUES,
  TASK_TYPE_VALUES,
} from "@/lib/schemas/workload-constants";

export const LeverBreakdownSchema = z.object({
  modelDowngradeUsd: z.number().nonnegative(),
  promptCachingUsd: z.number().nonnegative(),
  batchPricingUsd: z.number().nonnegative(),
  routingUsd: z.number().nonnegative(),
  tokenReductionUsd: z.number().nonnegative().default(0),
  outputOptimizationUsd: z.number().nonnegative().default(0),
  workloadDistributionUsd: z.number().nonnegative().default(0),
  meterlineCommittedUsd: z.number().nonnegative(),
});

export type LeverBreakdown = z.infer<typeof LeverBreakdownSchema>;

export const StageCostsSchema = z.object({
  baselineUsd: z.number().nonnegative(),
  afterDowngradeUsd: z.number().nonnegative(),
  afterTokenReductionUsd: z.number().nonnegative().optional(),
  afterCachingUsd: z.number().nonnegative(),
  afterOutputOptimizationUsd: z.number().nonnegative().optional(),
  afterBatchUsd: z.number().nonnegative(),
  afterWorkloadDistributionUsd: z.number().nonnegative().optional(),
  afterRoutingUsd: z.number().nonnegative(),
  afterMeterlineUsd: z.number().nonnegative(),
});

export type StageCosts = z.infer<typeof StageCostsSchema>;

export const StrategyEffectSchema = z.object({
  strategyId: z.enum([
    "model_downgrade",
    "token_reduction",
    "prompt_caching",
    "output_length_optimization",
    "batch_processing",
    "workload_distribution",
    "model_routing",
  ]),
  title: z.string(),
  independentSavingsUsd: z.number().nonnegative(),
  combinedSavingsUsd: z.number().nonnegative(),
  remainingSpendAfterUsd: z.number().nonnegative(),
  applicable: z.boolean(),
  confidence: z.enum(["high", "medium", "low"]),
  assumptionNote: z.string(),
});

export type StrategyEffect = z.infer<typeof StrategyEffectSchema>;

export const CalculationAuditTraceSchema = z.object({
  calculationVersion: z.string(),
  pricingSnapshotId: z.string(),
  pricingVersion: z.string(),
  region: z.enum(REGION_VALUES),
  originalInputs: z.object({
    monthlyRequests: z.number(),
    avgInputTokens: z.number(),
    avgOutputTokens: z.number(),
    repeatedPrefixShare: z.number(),
    batchEligibleShare: z.number(),
    offPeakShare: z.number(),
    tokenReductionShare: z.number(),
    outputReductionShare: z.number(),
    qualityRequirement: z.string(),
  }),
  pricingSnapshotUsed: z.object({
    currentModelSlug: z.string(),
    currentInputPer1mUsd: z.number(),
    currentOutputPer1mUsd: z.number(),
    recommendedModelSlug: z.string(),
    recommendedInputPer1mUsd: z.number(),
    recommendedOutputPer1mUsd: z.number(),
    sourceUrl: z.string(),
  }),
  formulas: z.array(z.string()),
  intermediateValues: z.record(z.string(), z.number()),
  finalMonthlyUsd: z.number().nonnegative(),
  costPerRequestUsd: z.number().nonnegative(),
  costPerMillionTokensUsd: z.number().nonnegative(),
  calculatedAt: z.string(),
});

export type CalculationAuditTrace = z.infer<typeof CalculationAuditTraceSchema>;

export const ModelAlternativeSchema = z.object({
  provider: z.enum(PROVIDER_VALUES),
  modelSlug: z.string(),
  displayName: z.string(),
  qualityTier: z.enum(QUALITY_TIER_VALUES),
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
  recommendedQualityTier: z.enum(QUALITY_TIER_VALUES),
  postOptimizationMonthlyUsd: z.number().nonnegative(),
  monthlySavingsUsd: z.number().nonnegative(),
  savingsPercentage: z.number().min(0).max(100),
  meterlineMonthlyUsd: z.number().nonnegative(),
  costPerRequestUsd: z.number().nonnegative().optional(),
  costPerMillionTokensUsd: z.number().nonnegative().optional(),
  levers: LeverBreakdownSchema,
  stageCosts: StageCostsSchema,
  strategyBreakdown: z.array(StrategyEffectSchema).optional(),
  auditTrace: CalculationAuditTraceSchema.optional(),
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
  calculationVersion: z.string().default("engine-v4.0"),
  pricingSnapshotDate: z.string(),
  pricingVersion: z.string(),
  pricingSnapshotId: z.string().optional(),
  currency: z.enum(CURRENCY_VALUES).default("USD"),
  fxRateUsed: z.number().positive().optional(),
  fxSnapshotDate: z.string().optional(),
  fxDisclaimer: z.string().optional(),
  rankingObjective: z.enum(RANKING_OBJECTIVE_VALUES).default("best_cost_quality").optional(),
  intakeMode: z.enum(INTAKE_MODE_VALUES),
  currentMonthlyUsd: z.number().nonnegative(),
  optimizedMonthlyUsd: z.number().nonnegative(),
  monthlySavingsUsd: z.number().nonnegative(),
  annualSavingsUsd: z.number().nonnegative(),
  savingsPercentage: z.number().min(0).max(100),
  meterlineMonthlyUsd: z.number().nonnegative(),
  meterlineAdditionalMonthlySavingsUsd: z.number().nonnegative(),
  meterlineAnnualSavingsUsd: z.number().nonnegative(),
  costPerRequestUsd: z.number().nonnegative().optional(),
  costPerMillionTokensUsd: z.number().nonnegative().optional(),
  savingsBand: z.enum(["high", "standard", "minimal"]),
  leverBreakdown: LeverBreakdownSchema,
  stageCosts: StageCostsSchema,
  reportStrategyBreakdown: z.array(StrategyEffectSchema).optional(),
  assumptions: z.array(z.string()),
  warnings: z.array(z.string()),
  provenanceSummary: ProvenanceSummarySchema.optional(),
  inputLines: z.array(WorkloadLineSchema).optional(),
  lines: z.array(LineRecommendationSchema),
  storageBackend: z.enum(["supabase", "local_dev_fallback"]),
});

export type OptimizationReport = z.infer<typeof OptimizationReportSchema>;
