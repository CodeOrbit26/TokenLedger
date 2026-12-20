import { brandConfig } from "@/config/brand";
import {
  getModelWithPricing,
  listAllModelsWithPricing,
  MODEL_PRICING_REGISTRY,
  PRICING_SNAPSHOT_DATE,
  PRICING_SNAPSHOT_ID,
  PRICING_VERSION,
  type ModelPricingEntry,
  type ModelWithPricing,
} from "@/lib/catalog/pricing";
import { getQualityTierPlacement } from "@/lib/catalog/quality-tiers";
import {
  calculateBaselineBreakdown,
  roundUsd,
} from "@/lib/engine/baseline";
import { buildTopThreeOptions } from "@/lib/engine/comparison";
import { findEligibleModelCandidates } from "@/lib/engine/eligibility";
import {
  FX_SNAPSHOT_DATE,
  FX_SOURCE_NOTE,
  getFxRateFromUsd,
} from "@/lib/engine/fx";
import {
  evaluateBatchLever,
  evaluateCommittedCapacityLever,
  evaluateOutputOptimizationLever,
  evaluatePromptCachingLever,
  evaluateRoutingLever,
  evaluateTokenReductionLever,
  evaluateWorkloadDistributionLever,
} from "@/lib/engine/levers";
import { ValidationError } from "@/lib/errors";
import type {
  CalculationAuditTrace,
  LeverBreakdown,
  LineRecommendation,
  OptimizationReport,
  StageCosts,
  StrategyEffect,
} from "@/lib/schemas/report";
import type {
  WorkloadLineInput,
  WorkloadSubmissionInput,
} from "@/lib/schemas/workload";
import type { RankingObjective } from "@/lib/schemas/workload-constants";

export const CALCULATION_VERSION = "engine-v4.0";

function buildOneSentenceReason(params: {
  current: ModelWithPricing;
  recommended: ModelWithPricing;
  downgradeUsd: number;
  tokenReductionUsd: number;
  cachingUsd: number;
  outputOptUsd: number;
  batchUsd: number;
  distributionUsd: number;
  routingUsd: number;
  line: WorkloadLineInput;
}): string {
  const {
    current,
    recommended,
    downgradeUsd,
    tokenReductionUsd,
    cachingUsd,
    outputOptUsd,
    batchUsd,
    distributionUsd,
    routingUsd,
    line,
  } = params;

  const actions: string[] = [];
  if (
    downgradeUsd > 0.5 &&
    recommended.model.modelSlug !== current.model.modelSlug
  ) {
    actions.push(
      `switching from ${current.model.displayName} to ${recommended.model.displayName} while meeting your ${line.qualityRequirement.replaceAll("_", " ")} bar`,
    );
  }
  if (tokenReductionUsd > 0.5) {
    actions.push(
      `trimming ${Math.round((line.tokenReductionShare ?? 0) * 100)}% redundant input prompt context`,
    );
  }
  if (cachingUsd > 0.5) {
    actions.push("enabling prompt caching on the repeated input prefix");
  }
  if (outputOptUsd > 0.5) {
    actions.push(
      `tightening output length by ${Math.round((line.outputReductionShare ?? 0) * 100)}%`,
    );
  }
  if (batchUsd > 0.5) {
    actions.push(
      `moving ${Math.round(line.batchEligibleShare * 100)}% async traffic to the Batch API`,
    );
  }
  if (distributionUsd > 0.5) {
    actions.push(
      `scheduling ${Math.round((line.offPeakShare ?? 0) * 100)}% load into off-peak pricing windows`,
    );
  }
  if (routingUsd > 0.5) {
    actions.push("routing 30% of simple turns to a compact model");
  }

  if (actions.length === 0) {
    return `${current.model.displayName} is already near the cost-efficiency frontier for this workload profile with minimal room for safe reductions.`;
  }

  const joined =
    actions.length === 1
      ? actions[0]
      : `${actions.slice(0, -1).join(", ")} and ${actions[actions.length - 1]}`;
  return `Biggest impact comes from ${joined}.`;
}

export interface EngineOptions {
  readonly allModels?: readonly ModelWithPricing[];
  readonly pricingRegistry?: Record<string, ModelPricingEntry>;
  readonly rankingObjective?: RankingObjective;
  readonly calculatedAt?: string;
}

export function optimizeWorkloadLine(
  line: WorkloadLineInput,
  options?: EngineOptions | readonly ModelWithPricing[],
): LineRecommendation {
  const resolvedOptions: EngineOptions = Array.isArray(options)
    ? { allModels: options }
    : ((options as EngineOptions | undefined) ?? {});

  const registry = resolvedOptions.pricingRegistry ?? MODEL_PRICING_REGISTRY;
  const allModels =
    resolvedOptions.allModels ?? listAllModelsWithPricing(registry);
  const rankingObjective =
    resolvedOptions.rankingObjective ?? "best_cost_quality";
  const calculatedAt =
    resolvedOptions.calculatedAt ?? new Date().toISOString();

  const current = getModelWithPricing(line.modelSlug, registry, undefined, {
    allowDeprecated: true,
  });
  if (!current) {
    throw new ValidationError(
      `Pricing is unavailable or model slug "${line.modelSlug}" is inactive for workload line "${line.label}".`,
    );
  }

  const baseline = calculateBaselineBreakdown(line, current);
  const currentMonthlyRaw = baseline.totalUsd;
  const warnings: string[] = [];
  if (current.model.availability === "deprecated" && current.model.deprecationNotice) {
    warnings.push(current.model.deprecationNotice);
  }
  if (baseline.conditionWarning) {
    warnings.push(baseline.conditionWarning);
  }

  // Stage 1: Model Downgrade
  const eligibility = findEligibleModelCandidates(
    line,
    allModels,
    rankingObjective,
  );
  warnings.push(...eligibility.warnings);

  const cheapestQualifying = eligibility.candidates[0];
  const shouldDowngrade =
    cheapestQualifying !== undefined &&
    cheapestQualifying.baseCostUsd < currentMonthlyRaw - 0.0001;

  const target = shouldDowngrade ? cheapestQualifying.candidate : current;
  const targetBaselineBreakdown =
    target.model.modelSlug === current.model.modelSlug
      ? baseline
      : calculateBaselineBreakdown(line, target);

  const afterDowngradeRaw = shouldDowngrade
    ? cheapestQualifying.baseCostUsd
    : currentMonthlyRaw;

  const targetPlacement = getQualityTierPlacement(
    target.model.modelSlug,
    line.taskType,
  ) ?? {
    qualityTier: "unverified" as const,
    benchmarkSourceName: "Provider Model Card",
    benchmarkSourceUrl: target.pricing.sourceUrl,
    rationale: "Retained current model baseline.",
    knownLimitations:
      "Retained current model because no qualifying cheaper candidate matched constraints.",
    confidence: "unverified" as const,
  };

  if (target.model.modelSlug !== current.model.modelSlug) {
    if (targetBaselineBreakdown.conditionWarning) {
      warnings.push(targetBaselineBreakdown.conditionWarning);
    }
    warnings.push(
      `Model replacement (${current.model.displayName} → ${target.model.displayName}) relies on public benchmark-tier placement and does not guarantee equivalent output quality; validate on a representative eval set before production cutover.`,
    );
  }

  const downgradeUsdRaw = Math.max(0, currentMonthlyRaw - afterDowngradeRaw);

  // Stage 2: Input Token Reduction (prompt compression / RAG pruning)
  const tokenRedEval = evaluateTokenReductionLever(
    afterDowngradeRaw,
    target,
    line,
  );
  const afterTokenReductionRaw = Math.max(
    0,
    afterDowngradeRaw - tokenRedEval.savingsUsd,
  );

  // Stage 3: Prompt Caching on selected target model
  const rawCachingEval = evaluatePromptCachingLever(line, target);
  if (rawCachingEval.warning) warnings.push(rawCachingEval.warning);

  // Stage 4: Output Length Optimization (uses exact untouched output spend after input-only stages)
  const previewAfterCaching = Math.max(
    0,
    afterTokenReductionRaw - rawCachingEval.savingsUsd,
  );
  const outputOptEval = evaluateOutputOptimizationLever(
    previewAfterCaching,
    target,
    line,
    targetBaselineBreakdown.outputCostUsd,
  );

  // Stage 5: Batch API pricing on remaining post-output spend
  const previewAfterOutputOpt = Math.max(
    0,
    previewAfterCaching - outputOptEval.savingsUsd,
  );
  const rawBatchEval = evaluateBatchLever(previewAfterOutputOpt, line, target);
  if (rawBatchEval.warning) warnings.push(rawBatchEval.warning);

  // Enforce non-stacking rule for providers where caching & Batch are mutually exclusive (e.g. AWS Bedrock Nova).
  let cachingEval = rawCachingEval;
  let batchEval = rawBatchEval;
  let adjustedOutputOptEval = outputOptEval;
  if (
    target.pricing.cacheIncompatibleWithBatch &&
    rawCachingEval.savingsUsd > 0 &&
    rawBatchEval.savingsUsd > 0
  ) {
    const batchOnlyAfterOutput = evaluateBatchLever(
      Math.max(
        0,
        afterTokenReductionRaw -
          evaluateOutputOptimizationLever(
            afterTokenReductionRaw,
            target,
            line,
            targetBaselineBreakdown.outputCostUsd,
          ).savingsUsd,
      ),
      line,
      target,
    );
    if (batchOnlyAfterOutput.savingsUsd >= rawCachingEval.savingsUsd) {
      cachingEval = {
        savingsUsd: 0,
        warning: `${target.model.displayName} does not allow stacking prompt caching with async Batch Inference; applied the larger Batch discount and excluded caching to avoid double-counting.`,
      };
      adjustedOutputOptEval = evaluateOutputOptimizationLever(
        afterTokenReductionRaw,
        target,
        line,
        targetBaselineBreakdown.outputCostUsd,
      );
      batchEval = batchOnlyAfterOutput;
      warnings.push(cachingEval.warning!);
    } else {
      batchEval = {
        savingsUsd: 0,
        warning: `${target.model.displayName} does not allow stacking prompt caching with async Batch Inference; applied the larger prompt caching savings and excluded Batch to avoid double-counting.`,
      };
      warnings.push(batchEval.warning!);
    }
  }

  const afterCachingRaw = Math.max(
    0,
    afterTokenReductionRaw - cachingEval.savingsUsd,
  );
  const afterOutputOptRaw = Math.max(
    0,
    afterCachingRaw - adjustedOutputOptEval.savingsUsd,
  );
  const afterBatchRaw = Math.max(0, afterOutputOptRaw - batchEval.savingsUsd);

  // Stage 6: Workload Distribution (off-peak schedule without double-counting batch)
  const distributionEval = evaluateWorkloadDistributionLever(
    afterBatchRaw,
    target,
    line,
  );
  if (distributionEval.warning) warnings.push(distributionEval.warning);
  const afterDistributionRaw = Math.max(
    0,
    afterBatchRaw - distributionEval.savingsUsd,
  );

  // Stage 7: Complexity Routing on remaining post-distribution spend
  const routingEval = evaluateRoutingLever({
    afterBatchMonthlyUsd: afterDistributionRaw,
    targetBaselineMonthlyUsd: afterDowngradeRaw,
    target,
    line,
    allModels,
  });
  if (routingEval.warning) warnings.push(routingEval.warning);
  const afterRoutingRaw = Math.max(
    0,
    afterDistributionRaw - routingEval.savingsUsd,
  );

  // Stage 8: Meterline Committed Capacity (explicit 20% scenario on remaining spend)
  const meterlineEval = evaluateCommittedCapacityLever(
    afterRoutingRaw,
    brandConfig.meterlineDiscountRate,
  );

  // Compute independent counterfactual deltas on ORIGINAL current model for transparent comparison
  const soloTokenRed = evaluateTokenReductionLever(
    currentMonthlyRaw,
    current,
    line,
  ).savingsUsd;
  const soloCaching = evaluatePromptCachingLever(line, current).savingsUsd;
  const soloOutputOpt = evaluateOutputOptimizationLever(
    currentMonthlyRaw,
    current,
    line,
  ).savingsUsd;
  const soloBatch = evaluateBatchLever(
    currentMonthlyRaw,
    line,
    current,
  ).savingsUsd;
  const soloDistribution = evaluateWorkloadDistributionLever(
    currentMonthlyRaw,
    current,
    line,
  ).savingsUsd;
  const soloRouting = evaluateRoutingLever({
    afterBatchMonthlyUsd: currentMonthlyRaw,
    targetBaselineMonthlyUsd: currentMonthlyRaw,
    target: current,
    line,
    allModels,
  }).savingsUsd;

  const strategyBreakdown: StrategyEffect[] = [
    {
      strategyId: "model_downgrade",
      title: "Model Tier Right-Sizing",
      independentSavingsUsd: roundUsd(downgradeUsdRaw),
      combinedSavingsUsd: roundUsd(downgradeUsdRaw),
      remainingSpendAfterUsd: roundUsd(afterDowngradeRaw),
      applicable: downgradeUsdRaw > 0.01,
      confidence: targetPlacement.confidence === "high" ? "high" : "medium",
      assumptionNote:
        downgradeUsdRaw > 0.01
          ? `Replaces ${current.model.displayName} with ${target.model.displayName} (${targetPlacement.qualityTier} tier).`
          : "Current model is already optimal under active constraints.",
    },
    {
      strategyId: "token_reduction",
      title: "Input Token Reduction",
      independentSavingsUsd: roundUsd(soloTokenRed),
      combinedSavingsUsd: roundUsd(tokenRedEval.savingsUsd),
      remainingSpendAfterUsd: roundUsd(afterTokenReductionRaw),
      applicable: (line.tokenReductionShare ?? 0) > 0,
      confidence: (line.tokenReductionShare ?? 0) > 0 ? "medium" : "low",
      assumptionNote:
        (line.tokenReductionShare ?? 0) > 0
          ? `Models ${Math.round((line.tokenReductionShare ?? 0) * 100)}% system-prompt / retrieved-chunk pruning on input tokens.`
          : "Not applied (set an optional input-trim % in Assumptions to model prompt/RAG compression).",
    },
    {
      strategyId: "prompt_caching",
      title: "Prefix Prompt Caching",
      independentSavingsUsd: roundUsd(soloCaching),
      combinedSavingsUsd: roundUsd(cachingEval.savingsUsd),
      remainingSpendAfterUsd: roundUsd(afterCachingRaw),
      applicable: cachingEval.savingsUsd > 0.01,
      confidence: target.model.supportsPromptCaching ? "high" : "low",
      assumptionNote:
        cachingEval.warning ??
        `Models 90% cache hit / 10% write cadence over ${Math.round(line.repeatedPrefixShare * 100)}% repeated input prefix.`,
    },
    {
      strategyId: "output_length_optimization",
      title: "Output Length Control",
      independentSavingsUsd: roundUsd(soloOutputOpt),
      combinedSavingsUsd: roundUsd(adjustedOutputOptEval.savingsUsd),
      remainingSpendAfterUsd: roundUsd(afterOutputOptRaw),
      applicable: (line.outputReductionShare ?? 0) > 0,
      confidence: (line.outputReductionShare ?? 0) > 0 ? "medium" : "low",
      assumptionNote:
        (line.outputReductionShare ?? 0) > 0
          ? `Models ${Math.round((line.outputReductionShare ?? 0) * 100)}% shorter completion lengths via structured JSON/max_tokens limits.`
          : "Not applied (set an optional output-trim % in Assumptions to model conciseness tuning).",
    },
    {
      strategyId: "batch_processing",
      title: "Asynchronous Batch API",
      independentSavingsUsd: roundUsd(soloBatch),
      combinedSavingsUsd: roundUsd(batchEval.savingsUsd),
      remainingSpendAfterUsd: roundUsd(afterBatchRaw),
      applicable: batchEval.savingsUsd > 0.01,
      confidence: target.model.supportsBatchApi ? "high" : "low",
      assumptionNote:
        batchEval.warning ??
        `Applies ${Math.round(target.pricing.batchDiscountRate * 100)}% Batch discount strictly to ${Math.round(line.batchEligibleShare * 100)}% async-tolerant traffic.`,
    },
    {
      strategyId: "workload_distribution",
      title: "Off-Peak / Window Scheduling",
      independentSavingsUsd: roundUsd(soloDistribution),
      combinedSavingsUsd: roundUsd(distributionEval.savingsUsd),
      remainingSpendAfterUsd: roundUsd(afterDistributionRaw),
      applicable: distributionEval.savingsUsd > 0.01,
      confidence:
        target.pricing.offPeakInputPer1mUsd != null ? "high" : "low",
      assumptionNote:
        distributionEval.warning ??
        `Shifts ${Math.round((line.offPeakShare ?? 0) * 100)}% flexible volume into off-peak provider pricing windows.`,
    },
    {
      strategyId: "model_routing",
      title: "Complexity Tier Routing",
      independentSavingsUsd: roundUsd(soloRouting),
      combinedSavingsUsd: roundUsd(routingEval.savingsUsd),
      remainingSpendAfterUsd: roundUsd(afterRoutingRaw),
      applicable: routingEval.savingsUsd > 0.01,
      confidence: "medium",
      assumptionNote:
        routingEval.routingNote ??
        "Disabled (requires routable task tier without strict frontier lock).",
    },
  ];

  const topThreeOptions = buildTopThreeOptions({
    candidates: eligibility.candidates,
    current,
    currentMonthlyRaw,
    postOptimizationRaw: afterRoutingRaw,
    targetPlacement,
    taskType: line.taskType,
    avgInputTokens: line.avgInputTokens,
    region: line.region,
    offPeakShare: line.offPeakShare,
    rankingObjective,
  });

  const currentMonthlyUsd = roundUsd(currentMonthlyRaw);
  const modelDowngradeUsd = roundUsd(downgradeUsdRaw);
  const tokenReductionUsd = roundUsd(tokenRedEval.savingsUsd);
  const promptCachingUsd = roundUsd(cachingEval.savingsUsd);
  const outputOptimizationUsd = roundUsd(adjustedOutputOptEval.savingsUsd);
  const batchPricingUsd = roundUsd(batchEval.savingsUsd);
  const workloadDistributionUsd = roundUsd(distributionEval.savingsUsd);
  const routingUsd = roundUsd(routingEval.savingsUsd);
  const meterlineCommittedUsd = roundUsd(meterlineEval.discountUsd);
  const postOptimizationMonthlyUsd = roundUsd(afterRoutingRaw);
  const monthlySavingsUsd = roundUsd(
    Math.max(0, currentMonthlyUsd - postOptimizationMonthlyUsd),
  );
  const meterlineMonthlyUsd = roundUsd(meterlineEval.netMonthlyUsd);
  const savingsPercentage =
    currentMonthlyUsd > 0
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round((monthlySavingsUsd / currentMonthlyUsd) * 1000) / 10,
          ),
        )
      : 0;

  const costPerRequestUsd =
    line.monthlyRequests > 0 ? afterRoutingRaw / line.monthlyRequests : 0;
  const costPerMillionTokensUsd =
    baseline.totalTokens > 0
      ? (afterRoutingRaw / baseline.totalTokens) * 1_000_000
      : 0;

  const stageCosts: StageCosts = {
    baselineUsd: currentMonthlyUsd,
    afterDowngradeUsd: roundUsd(afterDowngradeRaw),
    afterTokenReductionUsd: roundUsd(afterTokenReductionRaw),
    afterCachingUsd: roundUsd(afterCachingRaw),
    afterOutputOptimizationUsd: roundUsd(afterOutputOptRaw),
    afterBatchUsd: roundUsd(afterBatchRaw),
    afterWorkloadDistributionUsd: roundUsd(afterDistributionRaw),
    afterRoutingUsd: postOptimizationMonthlyUsd,
    afterMeterlineUsd: meterlineMonthlyUsd,
  };

  const levers: LeverBreakdown = {
    modelDowngradeUsd,
    promptCachingUsd,
    batchPricingUsd,
    routingUsd,
    tokenReductionUsd,
    outputOptimizationUsd,
    workloadDistributionUsd,
    meterlineCommittedUsd,
  };

  const auditTrace: CalculationAuditTrace = {
    calculationVersion: CALCULATION_VERSION,
    pricingSnapshotId: target.pricing.snapshotId,
    pricingVersion: PRICING_VERSION,
    region: line.region ?? "global",
    originalInputs: {
      monthlyRequests: line.monthlyRequests,
      avgInputTokens: line.avgInputTokens,
      avgOutputTokens: line.avgOutputTokens,
      repeatedPrefixShare: line.repeatedPrefixShare,
      batchEligibleShare: line.batchEligibleShare,
      offPeakShare: line.offPeakShare ?? 0,
      tokenReductionShare: line.tokenReductionShare ?? 0,
      outputReductionShare: line.outputReductionShare ?? 0,
      qualityRequirement: line.qualityRequirement,
    },
    pricingSnapshotUsed: {
      currentModelSlug: current.model.modelSlug,
      currentInputPer1mUsd: baseline.effectiveInputRatePer1mUsd,
      currentOutputPer1mUsd: baseline.effectiveOutputRatePer1mUsd,
      recommendedModelSlug: target.model.modelSlug,
      recommendedInputPer1mUsd: targetBaselineBreakdown.effectiveInputRatePer1mUsd,
      recommendedOutputPer1mUsd: targetBaselineBreakdown.effectiveOutputRatePer1mUsd,
      sourceUrl: target.pricing.sourceUrl,
    },
    formulas: [
      "inputTokens = monthlyRequests * avgInputTokens; outputTokens = monthlyRequests * avgOutputTokens",
      "baselineUsd = (inputTokens / 1e6) * effectiveInputRate + (outputTokens / 1e6) * effectiveOutputRate",
      "sequentialPipeline = baseline -> downgrade -> tokenReduction -> promptCaching -> outputOpt -> batch -> distribution -> routing -> meterline(20%)",
    ],
    intermediateValues: {
      inputTokensMonthly: baseline.inputTokens,
      outputTokensMonthly: baseline.outputTokens,
      baselineInputCostUsd: roundUsd(baseline.inputCostUsd),
      baselineOutputCostUsd: roundUsd(baseline.outputCostUsd),
      baselineTotalUsd: currentMonthlyUsd,
      afterDowngradeUsd: roundUsd(afterDowngradeRaw),
      afterTokenReductionUsd: roundUsd(afterTokenReductionRaw),
      afterCachingUsd: roundUsd(afterCachingRaw),
      afterOutputOptimizationUsd: roundUsd(afterOutputOptRaw),
      afterBatchUsd: roundUsd(afterBatchRaw),
      afterWorkloadDistributionUsd: roundUsd(afterDistributionRaw),
      afterRoutingUsd: postOptimizationMonthlyUsd,
      afterMeterlineUsd: meterlineMonthlyUsd,
    },
    finalMonthlyUsd: postOptimizationMonthlyUsd,
    costPerRequestUsd,
    costPerMillionTokensUsd,
    calculatedAt,
  };

  return {
    lineLabel: line.label,
    taskType: line.taskType,
    currentProvider: current.model.provider,
    currentModelSlug: current.model.modelSlug,
    currentModelName: current.model.displayName,
    currentMonthlyUsd,
    recommendedProvider: target.model.provider,
    recommendedModelSlug: target.model.modelSlug,
    recommendedModelName: target.model.displayName,
    recommendedQualityTier: targetPlacement.qualityTier,
    postOptimizationMonthlyUsd,
    monthlySavingsUsd,
    savingsPercentage,
    meterlineMonthlyUsd,
    costPerRequestUsd,
    costPerMillionTokensUsd,
    levers,
    stageCosts,
    strategyBreakdown,
    auditTrace,
    oneSentenceReason: buildOneSentenceReason({
      current,
      recommended: target,
      downgradeUsd: modelDowngradeUsd,
      tokenReductionUsd,
      cachingUsd: promptCachingUsd,
      outputOptUsd: outputOptimizationUsd,
      batchUsd: batchPricingUsd,
      distributionUsd: workloadDistributionUsd,
      routingUsd,
      line,
    }),
    routingNote: routingEval.routingNote,
    warnings: Array.from(new Set(warnings)),
    topThreeOptions,
  };
}

export function generateOptimizationReport(params: {
  publicId: string;
  submission: WorkloadSubmissionInput;
  storageBackend: "supabase" | "local_dev_fallback";
  createdAt?: string;
  calculatedAt?: string;
  options?: EngineOptions;
}): OptimizationReport {
  const { publicId, submission, storageBackend } = params;
  const createdAt = params.createdAt ?? new Date().toISOString();
  const calculatedAt = params.calculatedAt ?? createdAt;
  const rankingObjective =
    params.options?.rankingObjective ??
    submission.rankingObjective ??
    "best_cost_quality";
  const displayCurrency = submission.currency ?? "USD";

  const lines = submission.lines.map((line) =>
    optimizeWorkloadLine(line, {
      ...params.options,
      rankingObjective,
      calculatedAt,
    }),
  );

  const currentMonthlyUsd = roundUsd(
    lines.reduce((acc, item) => acc + item.currentMonthlyUsd, 0),
  );
  const optimizedMonthlyUsd = roundUsd(
    lines.reduce((acc, item) => acc + item.postOptimizationMonthlyUsd, 0),
  );
  const monthlySavingsUsd = roundUsd(
    Math.max(0, currentMonthlyUsd - optimizedMonthlyUsd),
  );
  const annualSavingsUsd = roundUsd(monthlySavingsUsd * 12);
  const savingsPercentage =
    currentMonthlyUsd > 0
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round((monthlySavingsUsd / currentMonthlyUsd) * 1000) / 10,
          ),
        )
      : 0;

  const meterlineMonthlyUsd = roundUsd(
    lines.reduce((acc, item) => acc + item.meterlineMonthlyUsd, 0),
  );
  const meterlineAdditionalMonthlySavingsUsd = roundUsd(
    Math.max(0, optimizedMonthlyUsd - meterlineMonthlyUsd),
  );
  const meterlineAnnualSavingsUsd = roundUsd(
    Math.max(0, currentMonthlyUsd - meterlineMonthlyUsd) * 12,
  );

  const totalRequests = submission.lines.reduce(
    (acc, item) => acc + item.monthlyRequests,
    0,
  );
  const totalTokens = submission.lines.reduce(
    (acc, item) => acc + item.monthlyRequests * (item.avgInputTokens + item.avgOutputTokens),
    0,
  );

  const leverBreakdown: LeverBreakdown = {
    modelDowngradeUsd: roundUsd(
      lines.reduce((acc, item) => acc + item.levers.modelDowngradeUsd, 0),
    ),
    tokenReductionUsd: roundUsd(
      lines.reduce((acc, item) => acc + (item.levers.tokenReductionUsd ?? 0), 0),
    ),
    promptCachingUsd: roundUsd(
      lines.reduce((acc, item) => acc + item.levers.promptCachingUsd, 0),
    ),
    outputOptimizationUsd: roundUsd(
      lines.reduce(
        (acc, item) => acc + (item.levers.outputOptimizationUsd ?? 0),
        0,
      ),
    ),
    batchPricingUsd: roundUsd(
      lines.reduce((acc, item) => acc + item.levers.batchPricingUsd, 0),
    ),
    workloadDistributionUsd: roundUsd(
      lines.reduce(
        (acc, item) => acc + (item.levers.workloadDistributionUsd ?? 0),
        0,
      ),
    ),
    routingUsd: roundUsd(
      lines.reduce((acc, item) => acc + item.levers.routingUsd, 0),
    ),
    meterlineCommittedUsd: roundUsd(
      lines.reduce((acc, item) => acc + item.levers.meterlineCommittedUsd, 0),
    ),
  };

  const stageCosts: StageCosts = {
    baselineUsd: currentMonthlyUsd,
    afterDowngradeUsd: roundUsd(
      lines.reduce((acc, item) => acc + item.stageCosts.afterDowngradeUsd, 0),
    ),
    afterTokenReductionUsd: roundUsd(
      lines.reduce(
        (acc, item) =>
          acc +
          (item.stageCosts.afterTokenReductionUsd ??
            item.stageCosts.afterDowngradeUsd),
        0,
      ),
    ),
    afterCachingUsd: roundUsd(
      lines.reduce((acc, item) => acc + item.stageCosts.afterCachingUsd, 0),
    ),
    afterOutputOptimizationUsd: roundUsd(
      lines.reduce(
        (acc, item) =>
          acc +
          (item.stageCosts.afterOutputOptimizationUsd ??
            item.stageCosts.afterCachingUsd),
        0,
      ),
    ),
    afterBatchUsd: roundUsd(
      lines.reduce((acc, item) => acc + item.stageCosts.afterBatchUsd, 0),
    ),
    afterWorkloadDistributionUsd: roundUsd(
      lines.reduce(
        (acc, item) =>
          acc +
          (item.stageCosts.afterWorkloadDistributionUsd ??
            item.stageCosts.afterBatchUsd),
        0,
      ),
    ),
    afterRoutingUsd: optimizedMonthlyUsd,
    afterMeterlineUsd: meterlineMonthlyUsd,
  };

  const firstStrategies = lines[0]?.strategyBreakdown ?? [];
  const reportStrategyBreakdown: StrategyEffect[] = firstStrategies.map(
    (template, idx) => ({
      strategyId: template.strategyId,
      title: template.title,
      independentSavingsUsd: roundUsd(
        lines.reduce(
          (acc, l) =>
            acc + (l.strategyBreakdown?.[idx]?.independentSavingsUsd ?? 0),
          0,
        ),
      ),
      combinedSavingsUsd: roundUsd(
        lines.reduce(
          (acc, l) =>
            acc + (l.strategyBreakdown?.[idx]?.combinedSavingsUsd ?? 0),
          0,
        ),
      ),
      remainingSpendAfterUsd: roundUsd(
        lines.reduce(
          (acc, l) =>
            acc + (l.strategyBreakdown?.[idx]?.remainingSpendAfterUsd ?? 0),
          0,
        ),
      ),
      applicable: lines.some((l) => l.strategyBreakdown?.[idx]?.applicable),
      confidence: template.confidence,
      assumptionNote: template.assumptionNote,
    }),
  );

  const assumptions = [
    "Levers execute sequentially without double-counting: Baseline → Model Tier Right-Sizing → Input Token Reduction → Prompt Caching → Output Optimization → Batch API → Off-Peak Distribution → Complexity Routing → Meterline Committed Capacity.",
    "Independent counterfactual savings per lever are computed strictly separately from combined sequential spend so overlapping discounts cannot inflate projected totals.",
    "Prompt caching assumes a 90% cache hit ratio and 10% cache write/refresh ratio, strictly gated by each provider's minimum prefix token threshold.",
    "Complexity routing (when applicable) assumes 30% of simple requests route to an eligible compact model while 70% remain on the target model; this is a modeling assumption, not measured latency telemetry.",
    `Meterline committed capacity models an assumed flat ${Math.round(brandConfig.meterlineDiscountRate * 100)}% commercial discount layered on top of optimized spend—distinct from verified public list rates.`,
  ];

  const warnings = Array.from(
    new Set(lines.flatMap((line) => line.warnings)),
  );

  let savingsBand: "high" | "standard" | "minimal" = "standard";
  if (monthlySavingsUsd >= brandConfig.highSavingsThresholdUsd) {
    savingsBand = "high";
  } else if (monthlySavingsUsd < brandConfig.lowSavingsThresholdUsd) {
    savingsBand = "minimal";
  }

  const explicitItems: string[] = [];
  const inferredItems: string[] = [];
  let explicitCount = 0;
  let inferredCount = 0;
  let missingCount = 0;

  for (const line of submission.lines) {
    if (line.fieldProvenance) {
      for (const [field, status] of Object.entries(line.fieldProvenance)) {
        if (
          status === "explicit" ||
          status === "imported_billing" ||
          status === "verified_provider"
        ) {
          explicitCount += 1;
          explicitItems.push(`${line.label}: ${field} (${status})`);
        } else if (status === "inferred" || status === "estimated") {
          inferredCount += 1;
          inferredItems.push(`${line.label}: ${field} (${status})`);
        } else if (status === "missing") {
          missingCount += 1;
        }
      }
    } else {
      const inferredSet = new Set(line.inferredFields);
      const totalFields = 10;
      const inf = inferredSet.size;
      explicitCount += Math.max(0, totalFields - inf);
      inferredCount += inf;
      explicitItems.push(
        `${line.label}: user-entered (${Math.max(0, totalFields - inf)} fields)`,
      );
      for (const field of inferredSet) {
        inferredItems.push(`${line.label}: ${field}`);
      }
    }
  }

  const sanitizedInputLines = submission.lines.map((line) => ({
    ...line,
    label: line.label.trim(),
  }));

  const reportTitle =
    submission.lines.length === 1
      ? `${submission.lines[0]!.label} Cost Audit`
      : `${submission.lines[0]!.label} + ${submission.lines.length - 1} More`;

  return {
    publicId,
    reportTitle,
    createdAt,
    calculatedAt,
    calculationVersion: CALCULATION_VERSION,
    pricingSnapshotDate: PRICING_SNAPSHOT_DATE,
    pricingSnapshotId: PRICING_SNAPSHOT_ID,
    pricingVersion: PRICING_VERSION,
    currency: displayCurrency,
    fxRateUsed: getFxRateFromUsd(displayCurrency),
    fxSnapshotDate: FX_SNAPSHOT_DATE,
    fxDisclaimer: displayCurrency === "USD" ? undefined : FX_SOURCE_NOTE,
    rankingObjective,
    intakeMode: submission.intakeMode,
    currentMonthlyUsd,
    optimizedMonthlyUsd,
    monthlySavingsUsd,
    annualSavingsUsd,
    savingsPercentage,
    meterlineMonthlyUsd,
    meterlineAdditionalMonthlySavingsUsd,
    meterlineAnnualSavingsUsd,
    costPerRequestUsd: totalRequests > 0 ? optimizedMonthlyUsd / totalRequests : 0,
    costPerMillionTokensUsd:
      totalTokens > 0 ? (optimizedMonthlyUsd / totalTokens) * 1_000_000 : 0,
    savingsBand,
    leverBreakdown,
    stageCosts,
    reportStrategyBreakdown,
    assumptions,
    warnings,
    provenanceSummary: {
      explicitCount,
      inferredCount,
      missingCount,
      explicitItems: explicitItems.slice(0, 16),
      inferredItems: inferredItems.slice(0, 16),
    },
    inputLines: sanitizedInputLines,
    lines,
    storageBackend,
  };
}
