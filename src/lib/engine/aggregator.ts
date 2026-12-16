import { brandConfig } from "@/config/brand";
import {
  getModelWithPricing,
  listAllModelsWithPricing,
  MODEL_PRICING_REGISTRY,
  PRICING_SNAPSHOT_DATE,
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
  evaluateBatchLever,
  evaluateCommittedCapacityLever,
  evaluatePromptCachingLever,
  evaluateRoutingLever,
} from "@/lib/engine/levers";
import { ValidationError } from "@/lib/errors";
import type {
  LeverBreakdown,
  LineRecommendation,
  OptimizationReport,
  StageCosts,
} from "@/lib/schemas/report";
import type {
  WorkloadLineInput,
  WorkloadSubmissionInput,
} from "@/lib/schemas/workload";

function buildOneSentenceReason(params: {
  current: ModelWithPricing;
  recommended: ModelWithPricing;
  downgradeUsd: number;
  cachingUsd: number;
  batchUsd: number;
  routingUsd: number;
  line: WorkloadLineInput;
}): string {
  const {
    current,
    recommended,
    downgradeUsd,
    cachingUsd,
    batchUsd,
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
  if (cachingUsd > 0.5) {
    actions.push("enabling prompt caching on the repeated input prefix");
  }
  if (batchUsd > 0.5) {
    actions.push(
      `moving ${Math.round(line.batchEligibleShare * 100)}% async traffic to the Batch API`,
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

  const current = getModelWithPricing(line.modelSlug, registry);
  if (!current) {
    throw new ValidationError(
      `Pricing is unavailable or model slug "${line.modelSlug}" is inactive for workload line "${line.label}".`,
    );
  }

  const baseline = calculateBaselineBreakdown(line, current);
  const currentMonthlyRaw = baseline.totalUsd;
  const warnings: string[] = [];
  if (baseline.conditionWarning) {
    warnings.push(baseline.conditionWarning);
  }

  // Stage 1: Model Downgrade
  const eligibility = findEligibleModelCandidates(line, allModels);
  warnings.push(...eligibility.warnings);

  const cheapestQualifying = eligibility.candidates[0];
  const shouldDowngrade =
    cheapestQualifying !== undefined &&
    cheapestQualifying.baseCostUsd < currentMonthlyRaw - 0.0001;

  const target = shouldDowngrade ? cheapestQualifying.candidate : current;
  const afterDowngradeRaw = shouldDowngrade
    ? cheapestQualifying.baseCostUsd
    : currentMonthlyRaw;

  const targetPlacement = getQualityTierPlacement(
    target.model.modelSlug,
    line.taskType,
  ) ?? {
    qualityTier: "strong" as const,
    benchmarkSourceName: "Provider Model Card",
    benchmarkSourceUrl: target.pricing.sourceUrl,
    rationale: "Retained current model baseline.",
    knownLimitations: "Retained because no qualifying cheaper candidate matched.",
    confidence: "medium" as const,
  };

  if (target.model.modelSlug !== current.model.modelSlug) {
    const targetCheck = calculateBaselineBreakdown(line, target);
    if (targetCheck.conditionWarning) {
      warnings.push(targetCheck.conditionWarning);
    }
  }

  const downgradeUsdRaw = Math.max(0, currentMonthlyRaw - afterDowngradeRaw);

  // Stage 2: Prompt Caching on selected target model
  const cachingEval = evaluatePromptCachingLever(line, target);
  if (cachingEval.warning) warnings.push(cachingEval.warning);
  const afterCachingRaw = Math.max(0, afterDowngradeRaw - cachingEval.savingsUsd);

  // Stage 3: Batch API pricing on remaining post-cache spend
  const batchEval = evaluateBatchLever(afterCachingRaw, line, target);
  if (batchEval.warning) warnings.push(batchEval.warning);
  const afterBatchRaw = Math.max(0, afterCachingRaw - batchEval.savingsUsd);

  // Stage 4: Complexity Routing on remaining post-batch spend
  const routingEval = evaluateRoutingLever({
    afterBatchMonthlyUsd: afterBatchRaw,
    targetBaselineMonthlyUsd: afterDowngradeRaw,
    target,
    line,
    allModels,
  });
  if (routingEval.warning) warnings.push(routingEval.warning);
  const afterRoutingRaw = Math.max(0, afterBatchRaw - routingEval.savingsUsd);

  // Stage 5: Meterline Committed Capacity (explicit 20% scenario on remaining spend)
  const meterlineEval = evaluateCommittedCapacityLever(
    afterRoutingRaw,
    brandConfig.meterlineDiscountRate,
  );

  const topThreeOptions = buildTopThreeOptions({
    candidates: eligibility.candidates,
    current,
    currentMonthlyRaw,
    postOptimizationRaw: afterRoutingRaw,
    targetPlacement,
    taskType: line.taskType,
    avgInputTokens: line.avgInputTokens,
  });

  const currentMonthlyUsd = roundUsd(currentMonthlyRaw);
  const modelDowngradeUsd = roundUsd(downgradeUsdRaw);
  const promptCachingUsd = roundUsd(cachingEval.savingsUsd);
  const batchPricingUsd = roundUsd(batchEval.savingsUsd);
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

  const stageCosts: StageCosts = {
    baselineUsd: currentMonthlyUsd,
    afterDowngradeUsd: roundUsd(afterDowngradeRaw),
    afterCachingUsd: roundUsd(afterCachingRaw),
    afterBatchUsd: roundUsd(afterBatchRaw),
    afterRoutingUsd: postOptimizationMonthlyUsd,
    afterMeterlineUsd: meterlineMonthlyUsd,
  };

  const levers: LeverBreakdown = {
    modelDowngradeUsd,
    promptCachingUsd,
    batchPricingUsd,
    routingUsd,
    meterlineCommittedUsd,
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
    levers,
    stageCosts,
    oneSentenceReason: buildOneSentenceReason({
      current,
      recommended: target,
      downgradeUsd: modelDowngradeUsd,
      cachingUsd: promptCachingUsd,
      batchUsd: batchPricingUsd,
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
  const { publicId, submission, storageBackend, options } = params;
  const createdAt = params.createdAt ?? new Date().toISOString();
  const calculatedAt = params.calculatedAt ?? createdAt;

  const lines = submission.lines.map((line) =>
    optimizeWorkloadLine(line, options),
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

  const leverBreakdown: LeverBreakdown = {
    modelDowngradeUsd: roundUsd(
      lines.reduce((acc, item) => acc + item.levers.modelDowngradeUsd, 0),
    ),
    promptCachingUsd: roundUsd(
      lines.reduce((acc, item) => acc + item.levers.promptCachingUsd, 0),
    ),
    batchPricingUsd: roundUsd(
      lines.reduce((acc, item) => acc + item.levers.batchPricingUsd, 0),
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
    afterCachingUsd: roundUsd(
      lines.reduce((acc, item) => acc + item.stageCosts.afterCachingUsd, 0),
    ),
    afterBatchUsd: roundUsd(
      lines.reduce((acc, item) => acc + item.stageCosts.afterBatchUsd, 0),
    ),
    afterRoutingUsd: optimizedMonthlyUsd,
    afterMeterlineUsd: meterlineMonthlyUsd,
  };

  const assumptions = [
    "Levers apply sequentially without double-counting: Baseline → Model Downgrade → Prompt Caching (on target model) → Batch API (on post-cache spend) → Complexity Routing (on post-batch spend) → Meterline Committed Capacity.",
    "Prompt caching assumes a 90% cache hit ratio and 10% cache write/refresh ratio, strictly gated by each provider's minimum prefix token threshold.",
    "Complexity routing (when applicable) assumes 30% of simple requests route to an eligible compact model while 70% remain on the target model; this is a model assumption, not measured latency/accuracy telemetry.",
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
        if (status === "explicit") {
          explicitCount += 1;
          explicitItems.push(`${line.label}: ${field}`);
        } else if (status === "inferred") {
          inferredCount += 1;
          inferredItems.push(`${line.label}: ${field}`);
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
    calculationVersion: "engine-v3.0",
    pricingSnapshotDate: PRICING_SNAPSHOT_DATE,
    pricingVersion: PRICING_VERSION,
    currency: "USD",
    intakeMode: submission.intakeMode,
    currentMonthlyUsd,
    optimizedMonthlyUsd,
    monthlySavingsUsd,
    annualSavingsUsd,
    savingsPercentage,
    meterlineMonthlyUsd,
    meterlineAdditionalMonthlySavingsUsd,
    meterlineAnnualSavingsUsd,
    savingsBand,
    leverBreakdown,
    stageCosts,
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
