import { describe, expect, it } from "vitest";
import { getModelWithPricing, listAllModelsWithPricing } from "@/lib/catalog";
import { calculateBaselineBreakdown } from "@/lib/engine/baseline";
import { findEligibleModelCandidates } from "@/lib/engine/eligibility";
import {
  convertUsdToCurrency,
  formatCurrencyAmount,
} from "@/lib/engine/fx";
import {
  generateOptimizationReport,
  optimizeWorkloadLine,
} from "@/lib/engine/optimization-engine";

describe("Phases 4–6 — Multi-Currency FX, Multi-Criteria Filtering, 7 Levers & Audit Traces", () => {
  it("computes independent vs combined savings across all 7 optimization strategies without double-counting", () => {
    const rec = optimizeWorkloadLine({
      label: "Enterprise Knowledge Pipeline",
      provider: "openai",
      modelSlug: "gpt-6.3-astra",
      monthlyRequests: 50_000,
      avgInputTokens: 6_000,
      avgOutputTokens: 1_000,
      taskType: "rag_qa",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.6,
      batchEligibleShare: 0.4,
      tokenReductionShare: 0.2,
      outputReductionShare: 0.15,
      inferredFields: [],
    });

    expect(rec.strategyBreakdown).toHaveLength(7);
    const sumCombined = rec.strategyBreakdown!.reduce(
      (acc, s) => acc + s.combinedSavingsUsd,
      0,
    );
    expect(sumCombined).toBeCloseTo(rec.monthlySavingsUsd, 0);

    // Individual counterfactuals evaluated on the expensive $8/$40 baseline exceed sequential combined post-downgrade levers
    const soloCache = rec.strategyBreakdown!.find(
      (s) => s.strategyId === "prompt_caching",
    )!;
    expect(soloCache.independentSavingsUsd).toBeGreaterThan(
      soloCache.combinedSavingsUsd,
    );

    expect(rec.auditTrace).toBeDefined();
    expect(rec.auditTrace?.calculationVersion).toBe("engine-v4.0");
    expect(rec.costPerRequestUsd).toBeGreaterThan(0);
    expect(rec.costPerMillionTokensUsd).toBeGreaterThan(0);
  });

  it("never fabricates token or output reduction when user did not opt in", () => {
    const rec = optimizeWorkloadLine({
      label: "Strict Baseline",
      provider: "openai",
      modelSlug: "gpt-4o",
      monthlyRequests: 20_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 200,
      taskType: "chat",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 0,
      batchEligibleShare: 0,
      inferredFields: [],
    });

    expect(rec.levers.tokenReductionUsd).toBe(0);
    expect(rec.levers.outputOptimizationUsd).toBe(0);
    expect(rec.levers.workloadDistributionUsd).toBe(0);
  });

  it("applies DeepSeek off-peak window distribution cleanly without fake Batch API overlap", () => {
    const rec = optimizeWorkloadLine({
      label: "Nightly DeepSeek Batch",
      provider: "deepseek",
      modelSlug: "deepseek-flash",
      monthlyRequests: 100_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 500,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0,
      batchEligibleShare: 0.9,
      offPeakShare: 0.8,
      inferredFields: [],
    });
    expect(rec.recommendedQualityTier).not.toBe("unverified");

    // Manually calculate Peak DeepSeek Flash:
    // Input: 100M * $0.30 = $30.00; Output: 50M * $1.20 = $60.00; Total Peak = $90.00
    const ds = getModelWithPricing("deepseek-flash")!;
    const peakBase = calculateBaselineBreakdown(
      { monthlyRequests: 100_000, avgInputTokens: 1_000, avgOutputTokens: 500 },
      ds,
    );
    expect(peakBase.totalUsd).toBeCloseTo(90, 4);

    // Ranking keeps or optimizes within eligible tiers; verify distribution savings matches off-peak share when retained
    const sameProviderRec = optimizeWorkloadLine(
      {
        label: "DeepSeek OffPeak Retained",
        provider: "deepseek",
        modelSlug: "deepseek-flash",
        monthlyRequests: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0,
        batchEligibleShare: 0.9,
        offPeakShare: 0.8,
        inferredFields: [],
      },
      { rankingObjective: "keep_current_provider" },
    );
    expect(sameProviderRec.recommendedModelSlug).toBe("deepseek-flash");
    expect(sameProviderRec.levers.batchPricingUsd).toBe(0);
    // 80% off-peak * 50% off-peak discount = 40% reduction -> $36 savings, $54 final
    expect(sameProviderRec.levers.workloadDistributionUsd).toBeCloseTo(36, 1);
    expect(sameProviderRec.postOptimizationMonthlyUsd).toBeCloseTo(54, 1);
  });

  it("enforces multi-criteria filters: tool calling, latency SLA, modalities, and unverified quality gating", () => {
    const allModels = listAllModelsWithPricing();

    const multimodalToolResult = findEligibleModelCandidates(
      {
        label: "Multimodal Agent",
        provider: "openai",
        modelSlug: "gpt-4o",
        monthlyRequests: 5_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 400,
        taskType: "agentic_multi_step",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0,
        batchEligibleShare: 0,
        requiredModalities: ["image", "text"],
        requireToolCalling: true,
        requireStructuredOutput: true,
        inferredFields: [],
      },
      allModels,
    );

    expect(
      multimodalToolResult.candidates.every(
        (c) =>
          c.candidate.model.modalities.includes("image") &&
          c.candidate.model.supportsToolCalling &&
          c.placement.qualityTier !== "unverified",
      ),
    ).toBe(true);

    // Unverified default catalog models never fabricate latency numbers to pass an explicit SLA
    const unbenchmarkedSlaResult = findEligibleModelCandidates(
      {
        label: "Voice Realtime Assistant",
        provider: "openai",
        modelSlug: "gpt-4o",
        monthlyRequests: 10_000,
        avgInputTokens: 500,
        avgOutputTokens: 150,
        taskType: "chat",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0,
        batchEligibleShare: 0,
        latencySlaMs: 400,
        inferredFields: [],
      },
      allModels,
      "lowest_latency",
    );

    expect(unbenchmarkedSlaResult.candidates).toHaveLength(0);
    expect(unbenchmarkedSlaResult.warnings.some((w) => w.includes("400ms latency SLA"))).toBe(true);

    // When verified latency telemetry IS attached, strictly enforce SLA & sort fastest first
    const measuredModels = allModels.slice(0, 4).map((m, idx) => ({
      ...m,
      model: {
        ...m.model,
        measuredLatencyMs: idx === 0 ? 650 : 180 + idx * 40,
      },
    }));

    const lowLatencyResult = findEligibleModelCandidates(
      {
        label: "Measured Realtime Assistant",
        provider: "openai",
        modelSlug: "gpt-4o",
        monthlyRequests: 10_000,
        avgInputTokens: 500,
        avgOutputTokens: 150,
        taskType: "chat",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0,
        batchEligibleShare: 0,
        latencySlaMs: 400,
        inferredFields: [],
      },
      measuredModels,
      "lowest_latency",
    );

    expect(lowLatencyResult.candidates.length).toBeGreaterThanOrEqual(1);
    expect(
      lowLatencyResult.candidates.every(
        (c) =>
          c.candidate.model.measuredLatencyMs !== null &&
          c.candidate.model.measuredLatencyMs <= 400,
      ),
    ).toBe(true);
    expect(lowLatencyResult.candidates[0]?.candidate.model.measuredLatencyMs).toBe(220);
  });

  it("supports deterministic FX conversion with explicit disclaimer for non-USD currencies", () => {
    const report = generateOptimizationReport({
      publicId: "rep_fx_test",
      storageBackend: "local_dev_fallback",
      submission: {
        intakeMode: "manual",
        currency: "INR",
        rankingObjective: "best_cost_quality",
        lines: [
          {
            label: "Mumbai Support Copilot",
            provider: "openai",
            modelSlug: "gpt-4o",
            monthlyRequests: 10_000,
            avgInputTokens: 1_000,
            avgOutputTokens: 200,
            taskType: "chat",
            qualityRequirement: "good_enough",
            repeatedPrefixShare: 0.4,
            batchEligibleShare: 0,
            region: "ap_south_1",
            inferredFields: [],
          },
        ],
      },
    });

    expect(report.currency).toBe("INR");
    expect(report.fxRateUsed).toBe(92.31);
    expect(report.fxDisclaimer).toContain("Indicative");
    expect(convertUsdToCurrency(100, "INR")).toBeCloseTo(9231, 2);
    expect(formatCurrencyAmount(100, "INR", 0)).toContain("₹");
  });

  it("computes exact post-cache output optimization savings without underestimating untouched output spend", () => {
    const rec = optimizeWorkloadLine(
      {
        label: "High-Cache Verbose Output",
        provider: "openai",
        modelSlug: "gpt-4.1",
        monthlyRequests: 100_000,
        avgInputTokens: 4_000,
        avgOutputTokens: 1_000,
        taskType: "chat",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixShare: 0.75,
        batchEligibleShare: 0,
        tokenReductionShare: 0.25,
        outputReductionShare: 0.2,
        inferredFields: [],
      },
      { rankingObjective: "keep_current_provider" },
    );

    // Output baseline on gpt-4.1 ($8/1M output): 100M * $8 = $800 exact untouched output spend.
    // 20% output reduction MUST save exactly $160.00 (not skewed by Stage 2/3 input cuts).
    expect(rec.recommendedModelSlug).toBe("gpt-4.1");
    expect(rec.levers.outputOptimizationUsd).toBeCloseTo(160, 1);

    const sumCombined = rec.strategyBreakdown!.reduce(
      (acc, s) => acc + s.combinedSavingsUsd,
      0,
    );
    expect(sumCombined).toBeCloseTo(rec.monthlySavingsUsd, 0);
  });

  it("never routes easy traffic to unverified-tier compact models", () => {
    const rec = optimizeWorkloadLine({
      label: "Support Chat Routing",
      provider: "openai",
      modelSlug: "gpt-4o",
      monthlyRequests: 40_000,
      avgInputTokens: 2_800,
      avgOutputTokens: 450,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.65,
      batchEligibleShare: 0,
      inferredFields: [],
    });

    expect(rec.routingNote ?? "").not.toMatch(/Amazon Nova|Kimi|GLM/i);
    expect(rec.warnings.join(" ")).toMatch(/representative eval set/i);
  });
});
