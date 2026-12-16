import { brandConfig } from "@/config/brand";
import {
  getModelWithPricing,
  listAllModelsWithPricing,
  PRICING_SNAPSHOT_DATE,
  type ModelWithPricing,
} from "@/lib/catalog/pricing";
import {
  getQualityTierPlacement,
  meetsQualityRequirement,
} from "@/lib/catalog/quality-tiers";
import {
  calculateBaselineMonthlyCostUsd,
  calculateBatchSavingsUsd,
  calculatePromptCachingSavingsUsd,
  roundUsd,
} from "@/lib/engine/cost-engine";
import { ValidationError } from "@/lib/errors";
import type {
  LeverBreakdown,
  LineRecommendation,
  ModelAlternative,
  OptimizationReport,
} from "@/lib/schemas/report";
import {
  TASK_TYPE_LABELS,
  type TaskType,
} from "@/lib/schemas/workload-constants";
import type {
  WorkloadLineInput,
  WorkloadSubmissionInput,
} from "@/lib/schemas/workload";

export const EASY_REQUEST_ROUTING_SHARE = 0.3;

const ROUTABLE_TASKS: ReadonlySet<TaskType> = new Set([
  "chat",
  "rag_qa",
  "code_generation",
  "agentic_multi_step",
]);

function buildTradeoffNote(
  candidate: ModelWithPricing,
  current: ModelWithPricing,
  taskType: TaskType,
  qualityTier: "frontier" | "strong" | "efficient",
): string {
  if (candidate.model.modelSlug === current.model.modelSlug) {
    return `Current model baseline (${qualityTier} tier for ${TASK_TYPE_LABELS[taskType]}).`;
  }
  const placement = getQualityTierPlacement(
    candidate.model.modelSlug,
    taskType,
  );
  const hostingNote = candidate.model.isOpenWeight
    ? `Open-weight model hosted on ${candidate.model.hostedBy ?? "managed infrastructure"}.`
    : "Managed proprietary API.";
  return placement
    ? `${placement.rationale} ${hostingNote}`
    : `${qualityTier} tier candidate. ${hostingNote}`;
}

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

export function optimizeWorkloadLine(
  line: WorkloadLineInput,
  allModels: readonly ModelWithPricing[] = listAllModelsWithPricing(),
): LineRecommendation {
  const current = getModelWithPricing(line.modelSlug);
  if (!current) {
    throw new ValidationError(
      `Unsupported model slug "${line.modelSlug}" in workload line "${line.label}".`,
    );
  }

  const requiredContext = line.avgInputTokens + line.avgOutputTokens;
  const currentMonthlyRaw = calculateBaselineMonthlyCostUsd(line, current);

  // 1. Model downgrade: find cheapest qualifying model that satisfies quality & context bounds.
  const qualifyingCandidates = allModels
    .filter((candidate) => {
      if (candidate.model.contextWindowTokens < requiredContext) return false;
      const placement = getQualityTierPlacement(
        candidate.model.modelSlug,
        line.taskType,
      );
      if (!placement) return false;
      return meetsQualityRequirement(
        placement.qualityTier,
        line.qualityRequirement,
        line.taskType,
      );
    })
    .map((candidate) => {
      const baseCost = calculateBaselineMonthlyCostUsd(line, candidate);
      const cacheSavings = calculatePromptCachingSavingsUsd(line, candidate);
      const afterCache = Math.max(0, baseCost - cacheSavings);
      const batchSavings = calculateBatchSavingsUsd(
        afterCache,
        line,
        candidate,
      );
      const netEffectiveCost = Math.max(0, afterCache - batchSavings);
      const placement = getQualityTierPlacement(
        candidate.model.modelSlug,
        line.taskType,
      )!;
      return {
        candidate,
        baseCost,
        netEffectiveCost,
        placement,
      };
    })
    .sort((a, b) => a.baseCost - b.baseCost);

  const cheapestQualifying = qualifyingCandidates[0];
  const shouldDowngrade =
    cheapestQualifying !== undefined &&
    cheapestQualifying.baseCost < currentMonthlyRaw - 0.0001;

  const target = shouldDowngrade ? cheapestQualifying.candidate : current;
  const targetBaselineRaw = shouldDowngrade
    ? cheapestQualifying.baseCost
    : currentMonthlyRaw;
  const targetPlacement = getQualityTierPlacement(
    target.model.modelSlug,
    line.taskType,
  ) ?? {
    qualityTier: "strong" as const,
    benchmarkSourceName: "Provider Model Card",
    benchmarkSourceUrl: target.pricing.sourceUrl,
    rationale: "Selected active baseline.",
  };

  const downgradeUsdRaw = Math.max(0, currentMonthlyRaw - targetBaselineRaw);

  // 2. Prompt caching applied ONLY to the selected target model (zero double counting).
  const cachingUsdRaw = calculatePromptCachingSavingsUsd(line, target);
  const afterCacheRaw = Math.max(0, targetBaselineRaw - cachingUsdRaw);

  // 3. Batch API pricing applied ONLY to remaining post-cache spend.
  const batchUsdRaw = calculateBatchSavingsUsd(afterCacheRaw, line, target);
  const afterBatchRaw = Math.max(0, afterCacheRaw - batchUsdRaw);

  // 4. Complexity routing: route 30% of easy requests to cheapest compact model
  // when target isn't already smallest and user permits non-frontier handling on easy turns.
  let routingUsdRaw = 0;
  let routingNote: string | null = null;
  if (
    line.qualityRequirement !== "must_stay_frontier" &&
    target.model.tierClass !== "smallest" &&
    ROUTABLE_TASKS.has(line.taskType) &&
    afterBatchRaw > 0
  ) {
    const compactCandidate = allModels
      .filter(
        (m) =>
          m.model.tierClass === "smallest" &&
          m.model.contextWindowTokens >= requiredContext,
      )
      .map((m) => ({
        item: m,
        baseCost: calculateBaselineMonthlyCostUsd(line, m),
      }))
      .sort((a, b) => a.baseCost - b.baseCost)[0];

    if (compactCandidate && compactCandidate.baseCost < targetBaselineRaw) {
      const compactRatio =
        targetBaselineRaw > 0
          ? Math.min(1, compactCandidate.baseCost / targetBaselineRaw)
          : 1;
      routingUsdRaw = Math.max(
        0,
        afterBatchRaw * EASY_REQUEST_ROUTING_SHARE * (1 - compactRatio),
      );
      if (routingUsdRaw > 0.01) {
        routingNote = `Assumes 30% of turns (simple intents, greetings, boilerplate lookups) route to ${compactCandidate.item.model.displayName} while 70% remain on ${target.model.displayName}.`;
      }
    }
  }

  const postOptimizationRaw = Math.max(0, afterBatchRaw - routingUsdRaw);

  // 5. Meterline committed capacity discount (flat 20% off remaining optimized spend).
  const meterlineDiscountRaw =
    postOptimizationRaw * brandConfig.meterlineDiscountRate;
  const meterlineMonthlyRaw = Math.max(
    0,
    postOptimizationRaw - meterlineDiscountRaw,
  );

  // Top 3 qualifying alternatives sorted by net effective cost.
  const rankedByNetCost = [...qualifyingCandidates]
    .sort((a, b) => a.netEffectiveCost - b.netEffectiveCost)
    .slice(0, 3);

  const topThreeOptions: ModelAlternative[] = (
    rankedByNetCost.length > 0
      ? rankedByNetCost
      : [
          {
            candidate: current,
            baseCost: currentMonthlyRaw,
            netEffectiveCost: postOptimizationRaw,
            placement: targetPlacement,
          },
        ]
  ).map((entry) => ({
    provider: entry.candidate.model.provider,
    modelSlug: entry.candidate.model.modelSlug,
    displayName: entry.candidate.model.displayName,
    qualityTier: entry.placement.qualityTier,
    projectedMonthlyUsd: roundUsd(entry.netEffectiveCost),
    monthlySavingsUsd: roundUsd(currentMonthlyRaw - entry.netEffectiveCost),
    tradeoffNote: buildTradeoffNote(
      entry.candidate,
      current,
      line.taskType,
      entry.placement.qualityTier,
    ),
    benchmarkSourceName: entry.placement.benchmarkSourceName,
    benchmarkSourceUrl: entry.placement.benchmarkSourceUrl,
  }));

  const currentMonthlyUsd = roundUsd(currentMonthlyRaw);
  const modelDowngradeUsd = roundUsd(downgradeUsdRaw);
  const promptCachingUsd = roundUsd(cachingUsdRaw);
  const batchPricingUsd = roundUsd(batchUsdRaw);
  const routingUsd = roundUsd(routingUsdRaw);
  const meterlineCommittedUsd = roundUsd(meterlineDiscountRaw);
  const postOptimizationMonthlyUsd = roundUsd(postOptimizationRaw);
  const monthlySavingsUsd = roundUsd(
    Math.max(0, currentMonthlyUsd - postOptimizationMonthlyUsd),
  );
  const meterlineMonthlyUsd = roundUsd(meterlineMonthlyRaw);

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
    meterlineMonthlyUsd,
    levers,
    oneSentenceReason: buildOneSentenceReason({
      current,
      recommended: target,
      downgradeUsd: modelDowngradeUsd,
      cachingUsd: promptCachingUsd,
      batchUsd: batchPricingUsd,
      routingUsd,
      line,
    }),
    routingNote,
    topThreeOptions,
  };
}

export function generateOptimizationReport(params: {
  publicId: string;
  submission: WorkloadSubmissionInput;
  storageBackend: "supabase" | "local_dev_fallback";
  createdAt?: string;
}): OptimizationReport {
  const { publicId, submission, storageBackend } = params;
  const createdAt = params.createdAt ?? new Date().toISOString();
  const lines = submission.lines.map((line) => optimizeWorkloadLine(line));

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

  let savingsBand: "high" | "standard" | "minimal" = "standard";
  if (monthlySavingsUsd >= brandConfig.highSavingsThresholdUsd) {
    savingsBand = "high";
  } else if (monthlySavingsUsd < brandConfig.lowSavingsThresholdUsd) {
    savingsBand = "minimal";
  }

  return {
    publicId,
    createdAt,
    pricingSnapshotDate: PRICING_SNAPSHOT_DATE,
    currency: "USD",
    intakeMode: submission.intakeMode,
    currentMonthlyUsd,
    optimizedMonthlyUsd,
    monthlySavingsUsd,
    annualSavingsUsd,
    meterlineMonthlyUsd,
    meterlineAdditionalMonthlySavingsUsd,
    meterlineAnnualSavingsUsd,
    savingsBand,
    leverBreakdown,
    lines,
    storageBackend,
  };
}
