import { describe, expect, it } from "vitest";
import { getModelWithPricing } from "@/lib/catalog/pricing";
import {
  calculateBaselineMonthlyCostUsd,
  calculateBatchSavingsUsd,
  calculatePromptCachingSavingsUsd,
} from "@/lib/engine/cost-engine";
import {
  generateOptimizationReport,
  optimizeWorkloadLine,
} from "@/lib/engine/optimization-engine";

describe("Deterministic Cost & Optimization Engine", () => {
  it("calculates baseline monthly cost accurately from per-1M token rates", () => {
    const gpt4o = getModelWithPricing("gpt-4o");
    expect(gpt4o).toBeDefined();

    // 100,000 req * 1,000 input = 100M input * $2.50 = $250
    // 100,000 req * 500 output = 50M output * $10.00 = $500
    const cost = calculateBaselineMonthlyCostUsd(
      {
        monthlyRequests: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
      },
      gpt4o!,
    );

    expect(cost).toBeCloseTo(750, 6);
  });

  it("never double-counts levers: sum of sequential levers equals current minus optimized", () => {
    const result = optimizeWorkloadLine({
      label: "Support Copilot",
      provider: "openai",
      modelSlug: "gpt-6.2-astra",
      monthlyRequests: 50_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 400,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.6,
      batchEligibleShare: 0.5,
      inferredFields: [],
    });

    const summedLevers =
      result.levers.modelDowngradeUsd +
      result.levers.promptCachingUsd +
      result.levers.batchPricingUsd +
      result.levers.routingUsd;

    const totalReduction =
      result.currentMonthlyUsd - result.postOptimizationMonthlyUsd;

    expect(result.postOptimizationMonthlyUsd).toBeGreaterThan(0);
    expect(summedLevers).toBeCloseTo(totalReduction, 1);
  });

  it("evaluates caching strictly on the downgraded target model rather than the replaced model", () => {
    const current = getModelWithPricing("gpt-6.2-astra")!;
    const line = {
      label: "Nightly Classification",
      provider: "openai" as const,
      modelSlug: "gpt-6.2-astra",
      monthlyRequests: 100_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 100,
      taskType: "classification_extraction" as const,
      qualityRequirement: "cheapest_that_works" as const,
      repeatedPrefixShare: 0.8,
      batchEligibleShare: 0.9,
      inferredFields: [],
    };

    const inflatedReplacedCaching = calculatePromptCachingSavingsUsd(
      line,
      current,
    );
    const recommendation = optimizeWorkloadLine(line);

    // Caching savings on the compact replacement must be drastically smaller than
    // what caching on GPT-6.2 Astra would have falsely claimed.
    expect(recommendation.levers.promptCachingUsd).toBeLessThan(
      inflatedReplacedCaching,
    );
  });

  it("calculates batch savings on remaining post-cache spend instead of uncached gross spend", () => {
    const model = getModelWithPricing("gpt-4o")!;
    const grossCost = 1000;
    const afterCacheCost = 600;

    const batchOnAfterCache = calculateBatchSavingsUsd(
      afterCacheCost,
      { batchEligibleShare: 0.5 },
      model,
    );

    expect(batchOnAfterCache).toBeCloseTo(150, 6);
    expect(batchOnAfterCache).toBeLessThan(grossCost * 0.5 * 0.5);
  });

  it("respects must_stay_frontier quality requirement by skipping efficient models and routing", () => {
    const result = optimizeWorkloadLine({
      label: "Complex Architecture Agent",
      provider: "openai",
      modelSlug: "gpt-6.2-astra",
      monthlyRequests: 20_000,
      avgInputTokens: 3_000,
      avgOutputTokens: 800,
      taskType: "agentic_multi_step",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 0.4,
      batchEligibleShare: 0.0,
      inferredFields: [],
    });

    expect(result.recommendedQualityTier).toBe("frontier");
    expect(result.levers.routingUsd).toBe(0);
    expect(result.routingNote).toBeNull();
  });

  it("classifies high (>=$1,000/mo) and minimal (<$50/mo) savings bands honestly", () => {
    const highReport = generateOptimizationReport({
      publicId: "rep_high",
      storageBackend: "local_dev_fallback",
      submission: {
        intakeMode: "manual",
        lines: [
          {
            label: "Heavy Frontier Chat",
            provider: "openai",
            modelSlug: "gpt-6.2-astra",
            monthlyRequests: 100_000,
            avgInputTokens: 3_000,
            avgOutputTokens: 600,
            taskType: "chat",
            qualityRequirement: "good_enough",
            repeatedPrefixShare: 0.5,
            batchEligibleShare: 0.2,
            inferredFields: [],
          },
        ],
      },
    });

    const minimalReport = generateOptimizationReport({
      publicId: "rep_low",
      storageBackend: "local_dev_fallback",
      submission: {
        intakeMode: "manual",
        lines: [
          {
            label: "Lean Classifier",
            provider: "groq",
            modelSlug: "llama-3.1-8b-instant",
            monthlyRequests: 25_000,
            avgInputTokens: 400,
            avgOutputTokens: 50,
            taskType: "classification_extraction",
            qualityRequirement: "cheapest_that_works",
            repeatedPrefixShare: 0.2,
            batchEligibleShare: 0.0,
            inferredFields: [],
          },
        ],
      },
    });

    expect(highReport.savingsBand).toBe("high");
    expect(highReport.monthlySavingsUsd).toBeGreaterThanOrEqual(1000);
    expect(highReport.meterlineMonthlyUsd).toBeCloseTo(
      highReport.optimizedMonthlyUsd * 0.8,
      1,
    );

    expect(minimalReport.savingsBand).toBe("minimal");
    expect(minimalReport.monthlySavingsUsd).toBeLessThan(50);
  });
});
