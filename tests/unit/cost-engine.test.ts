import { describe, expect, it } from "vitest";
import {
  getModelWithPricing,
  listAllModelsWithPricing,
  MODEL_CATALOGUE,
  MODEL_PRICING_REGISTRY,
  PRICING_VERSION,
  type ModelPricingEntry,
} from "@/lib/catalog";
import {
  calculateBaselineBreakdown,
  calculateBaselineMonthlyCostUsd,
} from "@/lib/engine/baseline";
import {
  calculateBatchSavingsUsd,
  calculatePromptCachingSavingsUsd,
} from "@/lib/engine/cost-engine";
import { findEligibleModelCandidates } from "@/lib/engine/eligibility";
import {
  evaluateCommittedCapacityLever,
  evaluatePromptCachingLever,
  evaluateRoutingLever,
} from "@/lib/engine/levers";
import {
  generateOptimizationReport,
  optimizeWorkloadLine,
} from "@/lib/engine/optimization-engine";
import { ValidationError } from "@/lib/errors";
import {
  QUALITY_REQUIREMENT_VALUES,
  TASK_TYPE_VALUES,
  type WorkloadLineInput,
} from "@/lib/schemas/workload";

describe("Deterministic Cost & Optimization Engine", () => {
  it("1. calculates input cost strictly from monthly requests and average input tokens", () => {
    const gpt4o = getModelWithPricing("gpt-4o")!;
    const breakdown = calculateBaselineBreakdown(
      { monthlyRequests: 100_000, avgInputTokens: 2_000, avgOutputTokens: 0 },
      gpt4o,
    );

    // 200M input tokens * $2.50 / 1M = $500
    expect(breakdown.inputTokens).toBe(200_000_000);
    expect(breakdown.inputCostUsd).toBeCloseTo(500, 6);
    expect(breakdown.outputCostUsd).toBe(0);
    expect(breakdown.totalUsd).toBeCloseTo(500, 6);
  });

  it("2. calculates output cost strictly from monthly requests and average output tokens", () => {
    const claudeOpus = getModelWithPricing("claude-opus-5-5")!;
    const breakdown = calculateBaselineBreakdown(
      { monthlyRequests: 50_000, avgInputTokens: 0, avgOutputTokens: 1_000 },
      claudeOpus,
    );

    // 50M output tokens * $20.00 / 1M = $1,000
    expect(breakdown.outputTokens).toBe(50_000_000);
    expect(breakdown.outputCostUsd).toBeCloseTo(1000, 6);
    expect(breakdown.inputCostUsd).toBe(0);
    expect(breakdown.totalUsd).toBeCloseTo(1000, 6);
  });

  it("3. calculates combined multi-line workload totals and savings percentage reproducibly", () => {
    const submission = {
      intakeMode: "manual" as const,
      lines: [
        {
          label: "Support Chat",
          provider: "openai" as const,
          modelSlug: "gpt-4o",
          monthlyRequests: 40_000,
          avgInputTokens: 2_500,
          avgOutputTokens: 400,
          taskType: "chat" as const,
          qualityRequirement: "good_enough" as const,
          repeatedPrefixShare: 0.6,
          batchEligibleShare: 0,
          inferredFields: [],
        },
        {
          label: "Nightly Classification",
          provider: "openai" as const,
          modelSlug: "gpt-4o",
          monthlyRequests: 200_000,
          avgInputTokens: 1_000,
          avgOutputTokens: 100,
          taskType: "classification_extraction" as const,
          qualityRequirement: "good_enough" as const,
          repeatedPrefixShare: 0.5,
          batchEligibleShare: 0.9,
          inferredFields: [],
        },
      ],
    };

    const runA = generateOptimizationReport({
      publicId: "rep_repro",
      submission,
      storageBackend: "local_dev_fallback",
      createdAt: "2026-12-16T00:00:00.000Z",
    });
    const runB = generateOptimizationReport({
      publicId: "rep_repro",
      submission,
      storageBackend: "local_dev_fallback",
      createdAt: "2026-12-16T00:00:00.000Z",
    });

    expect(runA).toEqual(runB);
    expect(runA.pricingVersion).toBe(PRICING_VERSION);
    expect(runA.currentMonthlyUsd).toBeCloseTo(
      runA.lines[0]!.currentMonthlyUsd + runA.lines[1]!.currentMonthlyUsd,
      2,
    );
    expect(runA.savingsPercentage).toBeGreaterThan(0);
    expect(runA.assumptions.length).toBeGreaterThanOrEqual(4);
  });

  it("4. selects cheapest eligible model downgrade without breaching quality tier", () => {
    const result = optimizeWorkloadLine({
      label: "Flagship Support Chat",
      provider: "openai",
      modelSlug: "gpt-6.2-astra",
      monthlyRequests: 25_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 400,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.5,
      batchEligibleShare: 0,
      inferredFields: [],
    });

    expect(result.levers.modelDowngradeUsd).toBeGreaterThan(0);
    expect(["frontier", "strong"]).toContain(result.recommendedQualityTier);
    expect(result.recommendedModelSlug).not.toBe("gpt-6.2-astra");
  });

  it("5. enforces prompt caching minimum token floors, cache write rates, and multi-request reuse", () => {
    const haiku = getModelWithPricing("claude-haiku-5-5")!;

    // Below Haiku's 4,096-token floor (2,000 * 0.5 = 1,000 tokens): savings must be $0 with warning
    const belowMin = evaluatePromptCachingLever(
      {
        monthlyRequests: 50_000,
        avgInputTokens: 2_000,
        repeatedPrefixShare: 0.5,
      },
      haiku,
    );
    expect(belowMin.savingsUsd).toBe(0);
    expect(belowMin.warning).toContain("4,096");

    // Single request cannot hit cache repeatedly
    const singleCall = evaluatePromptCachingLever(
      {
        monthlyRequests: 1,
        avgInputTokens: 10_000,
        repeatedPrefixShare: 0.8,
      },
      haiku,
    );
    expect(singleCall.savingsUsd).toBe(0);

    // Above 4,096 token floor with high reuse unlocks real cache savings
    const eligible = evaluatePromptCachingLever(
      {
        monthlyRequests: 10_000,
        avgInputTokens: 10_000,
        repeatedPrefixShare: 0.6,
      },
      haiku,
    );
    expect(eligible.savingsUsd).toBeGreaterThan(0);
    expect(eligible.warning).toBeNull();
  });

  it("6. computes batch savings strictly on remaining post-cache spend and excludes unsupported providers", () => {
    const gpt4o = getModelWithPricing("gpt-4o")!;
    const groqLlama = getModelWithPricing("llama-3.1-8b-instant")!;

    // Supported 50% batch discount on $600 remaining spend * 50% batchable = $150
    expect(
      calculateBatchSavingsUsd(600, { batchEligibleShare: 0.5 }, gpt4o),
    ).toBeCloseTo(150, 6);

    // Unsupported provider returns $0 (never fabricates batch discounts)
    expect(
      calculateBatchSavingsUsd(600, { batchEligibleShare: 0.8 }, groqLlama),
    ).toBe(0);
  });

  it("7. models conservative 30% routing split and disables routing when must_stay_frontier is set", () => {
    const allModels = listAllModelsWithPricing();
    const target = getModelWithPricing("claude-sonnet-5-5")!;

    const routable = evaluateRoutingLever({
      afterBatchMonthlyUsd: 1000,
      targetBaselineMonthlyUsd: 1200,
      target,
      allModels,
      line: {
        label: "Chat Copilot",
        provider: "anthropic",
        modelSlug: "claude-sonnet-5-5",
        monthlyRequests: 50_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 400,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.3,
        batchEligibleShare: 0,
        inferredFields: [],
      },
    });
    expect(routable.savingsUsd).toBeGreaterThan(0);
    expect(routable.routingNote).toContain("30%");

    const frontierLocked = evaluateRoutingLever({
      afterBatchMonthlyUsd: 1000,
      targetBaselineMonthlyUsd: 1200,
      target,
      allModels,
      line: {
        label: "Frontier Agent",
        provider: "anthropic",
        modelSlug: "claude-opus-5-5",
        monthlyRequests: 50_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 400,
        taskType: "agentic_multi_step",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixShare: 0.3,
        batchEligibleShare: 0,
        inferredFields: [],
      },
    });
    expect(frontierLocked.savingsUsd).toBe(0);
    expect(frontierLocked.routingNote).toBeNull();
  });

  it("8. calculates explicit 20% Meterline committed capacity on remaining spend only", () => {
    const committed = evaluateCommittedCapacityLever(500, 0.2);
    expect(committed.discountUsd).toBeCloseTo(100, 6);
    expect(committed.netMonthlyUsd).toBeCloseTo(400, 6);
  });

  it("9. handles unavailable/missing pricing cleanly without fabricating estimates", () => {
    const degradedRegistry: Record<string, ModelPricingEntry> = {
      ...MODEL_PRICING_REGISTRY,
      "llama-3.1-8b-instant": {
        ...MODEL_PRICING_REGISTRY["llama-3.1-8b-instant"]!,
        availability: "unavailable",
      },
    };
    const availableModels = listAllModelsWithPricing(degradedRegistry);

    expect(
      availableModels.some((m) => m.model.modelSlug === "llama-3.1-8b-instant"),
    ).toBe(false);

    expect(() =>
      optimizeWorkloadLine(
        {
          label: "Unavailable Current Model",
          provider: "groq",
          modelSlug: "llama-3.1-8b-instant",
          monthlyRequests: 10_000,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "chat",
          qualityRequirement: "cheapest_that_works",
          repeatedPrefixShare: 0,
          batchEligibleShare: 0,
          inferredFields: [],
        },
        { pricingRegistry: degradedRegistry, allModels: availableModels },
      ),
    ).toThrow(ValidationError);
  });

  it("10. enforces quality eligibility, restricted task bans, and context window bounds", () => {
    const allModels = listAllModelsWithPricing();

    // High-context 300K workload must exclude 128K/131K/256K/272K models
    const longContextEligibility = findEligibleModelCandidates(
      {
        label: "Massive Repo RAG",
        provider: "google",
        modelSlug: "gemini-4-carbon",
        monthlyRequests: 1_000,
        avgInputTokens: 290_000,
        avgOutputTokens: 10_000,
        taskType: "rag_qa",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0.7,
        batchEligibleShare: 0,
        inferredFields: [],
      },
      allModels,
    );
    expect(
      longContextEligibility.candidates.every(
        (c) => c.candidate.model.contextWindowTokens >= 300_000,
      ),
    ).toBe(true);
    expect(longContextEligibility.warnings.length).toBeGreaterThan(0);

    // Ministral 3 3B must never be recommended for code_generation or agentic_multi_step
    const codeEligibility = findEligibleModelCandidates(
      {
        label: "Code Assistant",
        provider: "openai",
        modelSlug: "gpt-4o",
        monthlyRequests: 10_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 500,
        taskType: "code_generation",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0.2,
        batchEligibleShare: 0,
        inferredFields: [],
      },
      allModels,
    );
    expect(
      codeEligibility.candidates.some(
        (c) => c.candidate.model.modelSlug === "ministral-3b-2512",
      ),
    ).toBe(false);

    // Off-Peak DeepSeek rate must be excluded for non-deferrable synchronous workloads
    expect(
      codeEligibility.candidates.some(
        (c) => c.candidate.model.modelSlug === "deepseek-flash-offpeak",
      ),
    ).toBe(false);

    const asyncCodeEligibility = findEligibleModelCandidates(
      {
        label: "Nightly Code Indexer",
        provider: "openai",
        modelSlug: "gpt-4o",
        monthlyRequests: 10_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 500,
        taskType: "code_generation",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.2,
        batchEligibleShare: 0.9,
        inferredFields: [],
      },
      allModels,
    );
    expect(
      asyncCodeEligibility.candidates.some(
        (c) => c.candidate.model.modelSlug === "deepseek-flash-offpeak",
      ),
    ).toBe(true);
  });

  it("11. guarantees non-double-counting across sequential intermediate stages", () => {
    const current = getModelWithPricing("gpt-6.2-astra")!;
    const line: WorkloadLineInput = {
      label: "High-Volume Enterprise Assistant",
      provider: "openai",
      modelSlug: "gpt-6.2-astra",
      monthlyRequests: 80_000,
      avgInputTokens: 5_000,
      avgOutputTokens: 500,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.7,
      batchEligibleShare: 0.5,
      inferredFields: [],
    };

    const inflatedReplacedCache = calculatePromptCachingSavingsUsd(
      line,
      current,
    );
    const rec = optimizeWorkloadLine(line);

    expect(rec.levers.promptCachingUsd).toBeLessThan(inflatedReplacedCache);
    expect(rec.stageCosts.baselineUsd).toBeGreaterThanOrEqual(
      rec.stageCosts.afterDowngradeUsd,
    );
    expect(rec.stageCosts.afterDowngradeUsd).toBeGreaterThanOrEqual(
      rec.stageCosts.afterCachingUsd,
    );
    expect(rec.stageCosts.afterCachingUsd).toBeGreaterThanOrEqual(
      rec.stageCosts.afterBatchUsd,
    );
    expect(rec.stageCosts.afterBatchUsd).toBeGreaterThanOrEqual(
      rec.stageCosts.afterRoutingUsd,
    );
    expect(rec.stageCosts.afterRoutingUsd).toBeGreaterThanOrEqual(
      rec.stageCosts.afterMeterlineUsd,
    );

    const summedCoreLevers =
      rec.levers.modelDowngradeUsd +
      rec.levers.promptCachingUsd +
      rec.levers.batchPricingUsd +
      rec.levers.routingUsd;
    expect(summedCoreLevers).toBeCloseTo(
      rec.currentMonthlyUsd - rec.postOptimizationMonthlyUsd,
      1,
    );
  });

  it("12. handles boundary conditions: zero output tokens, single call, and Haiku >100K 5x tier", () => {
    const haiku = getModelWithPricing("claude-haiku-5-5")!;
    const standardHaikuCost = calculateBaselineMonthlyCostUsd(
      { monthlyRequests: 100, avgInputTokens: 50_000, avgOutputTokens: 0 },
      haiku,
    );
    const longContextHaikuBreakdown = calculateBaselineBreakdown(
      { monthlyRequests: 100, avgInputTokens: 120_000, avgOutputTokens: 0 },
      haiku,
    );

    // 100 * 50K = 5M * $0.10 = $0.50; 100 * 120K = 12M * $0.50 (5x tier!) = $6.00
    expect(standardHaikuCost).toBeCloseTo(0.5, 6);
    expect(longContextHaikuBreakdown.totalUsd).toBeCloseTo(6.0, 6);
    expect(longContextHaikuBreakdown.conditionWarning).toContain("5x");
  });

  it("property-based invariants: holds conservation, bounds, and monotonicity across 120 seeded workloads", () => {
    // Deterministic Lehmer LCG PRNG for reproducible property-based coverage
    let seed = 424242;
    const nextRand = () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    };

    const availableModels = MODEL_CATALOGUE.filter(
      (m) => m.availability === "available",
    );

    for (let i = 0; i < 120; i += 1) {
      const model =
        availableModels[Math.floor(nextRand() * availableModels.length)]!;
      const taskType =
        TASK_TYPE_VALUES[Math.floor(nextRand() * TASK_TYPE_VALUES.length)]!;
      const qualityRequirement =
        QUALITY_REQUIREMENT_VALUES[
          Math.floor(nextRand() * QUALITY_REQUIREMENT_VALUES.length)
        ]!;

      const maxInput = Math.min(80_000, Math.floor(model.contextWindowTokens * 0.7));
      const avgInputTokens = Math.max(50, Math.floor(nextRand() * maxInput));
      const avgOutputTokens = Math.floor(nextRand() * 4_000);
      const monthlyRequests = Math.max(1, Math.floor(nextRand() * 250_000));
      const repeatedPrefixShare = Math.round(nextRand() * 100) / 100;
      const batchEligibleShare = Math.round(nextRand() * 100) / 100;

      const line: WorkloadLineInput = {
        label: `Prop Line #${i}`,
        provider: model.provider,
        modelSlug: model.modelSlug,
        monthlyRequests,
        avgInputTokens,
        avgOutputTokens,
        taskType,
        qualityRequirement,
        repeatedPrefixShare,
        batchEligibleShare,
        inferredFields: [],
      };

      const rec = optimizeWorkloadLine(line);

      // Invariant 1: Non-negativity and upper bounds
      expect(rec.currentMonthlyUsd).toBeGreaterThanOrEqual(0);
      expect(rec.postOptimizationMonthlyUsd).toBeGreaterThanOrEqual(0);
      expect(rec.postOptimizationMonthlyUsd).toBeLessThanOrEqual(
        rec.currentMonthlyUsd + 0.01,
      );
      expect(rec.meterlineMonthlyUsd).toBeLessThanOrEqual(
        rec.postOptimizationMonthlyUsd + 0.01,
      );
      expect(rec.savingsPercentage).toBeGreaterThanOrEqual(0);
      expect(rec.savingsPercentage).toBeLessThanOrEqual(100);

      // Invariant 2: Monotonic intermediate stages
      expect(rec.stageCosts.baselineUsd).toBeGreaterThanOrEqual(
        rec.stageCosts.afterDowngradeUsd - 0.01,
      );
      expect(rec.stageCosts.afterDowngradeUsd).toBeGreaterThanOrEqual(
        rec.stageCosts.afterCachingUsd - 0.01,
      );
      expect(rec.stageCosts.afterCachingUsd).toBeGreaterThanOrEqual(
        rec.stageCosts.afterBatchUsd - 0.01,
      );
      expect(rec.stageCosts.afterBatchUsd).toBeGreaterThanOrEqual(
        rec.stageCosts.afterRoutingUsd - 0.01,
      );

      // Invariant 3: Core lever conservation (within rounding tolerance across 4 stages)
      const leverSum =
        rec.levers.modelDowngradeUsd +
        rec.levers.promptCachingUsd +
        rec.levers.batchPricingUsd +
        rec.levers.routingUsd;
      expect(leverSum).toBeCloseTo(
        rec.currentMonthlyUsd - rec.postOptimizationMonthlyUsd,
        0,
      );
    }
  });
});
