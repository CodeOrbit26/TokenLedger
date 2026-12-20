import { describe, expect, it } from "vitest";
import {
  computeSnapshotChangeLogs,
  MODEL_CATALOGUE,
  MODEL_PRICING_REGISTRY,
  PRICING_PROVIDERS,
  PRICING_SNAPSHOT_ID,
  resolveCanonicalModelSlug,
  resolveEffectiveRates,
  validatePricingCatalog,
} from "@/lib/catalog";
import { runControlledPricingIngestion } from "@/lib/catalog/ingestion";
import { isPricingAvailable, getModelWithPricing } from "@/lib/catalog/pricing";

describe("Phase 2 — Verified Multi-Provider Pricing Catalog & Snapshot Integrity", () => {
  it("validates all 9 providers, 35 models, and official pricing snapshots with zero schema defects", () => {
    expect(PRICING_PROVIDERS).toHaveLength(9);
    const result = validatePricingCatalog();
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.validModelCount).toBe(MODEL_CATALOGUE.length);
    expect(result.validSnapshotCount).toBe(MODEL_CATALOGUE.length);
  });

  it("distinguishes null unavailable pricing cleanly from zero-cost endpoints", () => {
    const model = MODEL_CATALOGUE.find((m) => m.modelSlug === "gpt-4o")!;
    const unavailableSnapshot = {
      ...MODEL_PRICING_REGISTRY["gpt-4o"]!,
      availability: "unavailable" as const,
      inputPer1mUsd: null,
      outputPer1mUsd: null,
    };

    expect(isPricingAvailable(model, unavailableSnapshot)).toBe(false);
    expect(() =>
      resolveEffectiveRates(unavailableSnapshot, 1000, "GPT-4o"),
    ).toThrow(/unavailable/i);

    const validation = validatePricingCatalog([model], {
      "gpt-4o": unavailableSnapshot,
    });
    expect(validation.ok).toBe(true);
    expect(validation.unavailableCount).toBe(1);
  });

  it("resolves canonical model aliases transparently and reflects corrected Mistral Large 4 rates", () => {
    expect(resolveCanonicalModelSlug("gpt-6.2-astra")).toBe("gpt-6.3-astra");
    expect(resolveCanonicalModelSlug("gpt-6.1-sol")).toBe("gpt-6.2-sol");
    expect(resolveCanonicalModelSlug("deepseek-flash-offpeak")).toBe(
      "deepseek-flash",
    );

    const mistralLarge = getModelWithPricing("mistral-large-4");
    expect(mistralLarge?.pricing.inputPer1mUsd).toBe(0.7);
    expect(mistralLarge?.pricing.outputPer1mUsd).toBe(2.1);
    expect(mistralLarge?.pricing.cachedInputReadPer1mUsd).toBe(0.07);

    const flashLite = getModelWithPricing("gemini-3.1-flash-lite");
    expect(flashLite?.pricing.inputPer1mUsd).toBe(0.25);
    expect(flashLite?.pricing.outputPer1mUsd).toBe(1.5);
    expect(flashLite?.pricing.batchInputPer1mUsd).toBe(0.125);
    expect(flashLite?.pricing.batchOutputPer1mUsd).toBe(0.75);
  });

  it("applies regional residency multipliers and DeepSeek Off-Peak window blending", () => {
    const astra = MODEL_PRICING_REGISTRY["gpt-6.3-astra"]!;
    const globalRates = resolveEffectiveRates(astra, 2000, "GPT-6.3 Astra", {
      region: "global",
    });
    const usRates = resolveEffectiveRates(astra, 2000, "GPT-6.3 Astra", {
      region: "us",
    });
    expect(usRates.inputPer1mUsd).toBeCloseTo(globalRates.inputPer1mUsd * 1.1, 6);

    const dsFlash = MODEL_PRICING_REGISTRY["deepseek-flash"]!;
    const fullPeak = resolveEffectiveRates(dsFlash, 2000, "DeepSeek Flash", {
      offPeakShare: 0,
    });
    const halfOffPeak = resolveEffectiveRates(dsFlash, 2000, "DeepSeek Flash", {
      offPeakShare: 0.5,
    });
    expect(fullPeak.inputPer1mUsd).toBe(0.3);
    expect(halfOffPeak.inputPer1mUsd).toBeCloseTo(0.225, 6);
  });

  it("records immutable PricingChangeLog diffs without overwriting prior snapshot versions", async () => {
    const prev = { ...MODEL_PRICING_REGISTRY };
    const nextSnapshotId = "snap_2026_12_18_test";
    const next = {
      ...MODEL_PRICING_REGISTRY,
      "mistral-large-4": {
        ...MODEL_PRICING_REGISTRY["mistral-large-4"]!,
        snapshotId: nextSnapshotId,
        pricingVersion: "2026-12-18.v1",
        inputPer1mUsd: 0.65,
      },
    };

    const logs = computeSnapshotChangeLogs({
      previousSnapshots: prev,
      nextSnapshots: next,
      recordedAt: "2026-12-18T00:00:00Z",
    });

    expect(logs.some((l) => l.modelSlug === "mistral-large-4" && l.fieldChanged === "inputPer1mUsd")).toBe(
      true,
    );
    expect(PRICING_SNAPSHOT_ID).toBe("snap_2026_12_20_v1");

    const dryRun = await runControlledPricingIngestion({
      nextSnapshots: next,
      previousSnapshots: prev,
      persist: false,
    });
    expect(dryRun.ok).toBe(true);
    expect(dryRun.changeLogsRecorded).toBeGreaterThanOrEqual(1);
  });

  it("applies 2026-12-20 audit corrections: GPT-6 2x/1.5x long-context, deprecated OpenAI exclusion, Bedrock Batch/Nova cache, Mistral null cache, Fireworks cache, Groq typo fix", async () => {
    const { optimizeWorkloadLine } = await import("@/lib/engine/optimization-engine");
    const { findEligibleModelCandidates } = await import("@/lib/engine/eligibility");
    const { evaluatePromptCachingLever } = await import("@/lib/engine/levers");
    const { listAllModelsWithPricing } = await import("@/lib/catalog/pricing");

    // 1. OpenAI GPT-6 >272K context applies 2x input/cached and 1.5x output
    for (const slug of ["gpt-6.3-astra", "gpt-6.2-sol", "gpt-6.1-terra", "gpt-6-luna"]) {
      const snap = MODEL_PRICING_REGISTRY[slug]!;
      const std = resolveEffectiveRates(snap, 100_000, slug);
      const long = resolveEffectiveRates(snap, 300_000, slug);
      expect(long.inputPer1mUsd).toBeCloseTo(std.inputPer1mUsd * 2, 6);
      expect(long.cachedReadPer1mUsd).toBeCloseTo((std.cachedReadPer1mUsd ?? 0) * 2, 6);
      expect(long.outputPer1mUsd).toBeCloseTo(std.outputPer1mUsd * 1.5, 6);
    }

    // 2. Deprecated OpenAI models remain auditable as baseline (with shutdown warning) but are excluded from recommendations
    const eligible = findEligibleModelCandidates(
      {
        label: "Legacy GPT-4o Audit",
        provider: "openai",
        modelSlug: "gpt-4o",
        monthlyRequests: 10_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 200,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0,
        batchEligibleShare: 0,
        inferredFields: [],
      },
      listAllModelsWithPricing(),
    );
    for (const dep of ["gpt-4o", "gpt-4.1", "gpt-4.1-mini", "gpt-4o-mini"]) {
      expect(eligible.candidates.some((c) => c.candidate.model.modelSlug === dep)).toBe(false);
    }
    const legacyAudit = optimizeWorkloadLine({
      label: "Legacy GPT-4o Audit",
      provider: "openai",
      modelSlug: "gpt-4o",
      monthlyRequests: 10_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 200,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0,
      batchEligibleShare: 0,
      inferredFields: [],
    });
    expect(legacyAudit.warnings.join(" ")).toContain("Jan 14, 2027");
    expect(["gpt-4o", "gpt-4.1", "gpt-4.1-mini", "gpt-4o-mini"]).not.toContain(
      legacyAudit.recommendedModelSlug,
    );

    // 3. AWS Bedrock Llama 3.3 70B Batch API & Nova 90% cache / min 1,000 / non-stacking guard
    const bedrockLlama = getModelWithPricing("bedrock-llama-3.3-70b")!;
    expect(bedrockLlama.model.supportsBatchApi).toBe(true);
    expect(bedrockLlama.pricing.batchInputPer1mUsd).toBe(0.36);
    expect(bedrockLlama.pricing.batchOutputPer1mUsd).toBe(0.36);

    const novaPro = getModelWithPricing("amazon-nova-pro")!;
    expect(novaPro.pricing.cacheMinPrefixTokens).toBe(1000);
    expect(novaPro.pricing.cachedInputReadPer1mUsd).toBe(0.08);
    expect(novaPro.pricing.cacheIncompatibleWithBatch).toBe(true);

    // Non-stacking check: Nova Pro cannot claim both cache and batch savings simultaneously
    const novaRec = optimizeWorkloadLine(
      {
        label: "Nova Pro Batch + Cache Conflict",
        provider: "aws_bedrock",
        modelSlug: "amazon-nova-pro",
        monthlyRequests: 50_000,
        avgInputTokens: 4_000,
        avgOutputTokens: 500,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.75,
        batchEligibleShare: 0.8,
        inferredFields: [],
      },
      { allModels: [novaPro] },
    );
    const bothPositive =
      novaRec.levers.promptCachingUsd > 0 && novaRec.levers.batchPricingUsd > 0;
    expect(bothPositive).toBe(false);
    expect(novaRec.warnings.join(" ")).toMatch(/cannot|does not allow stacking/i);

    // 4. Mistral Small 4 & Ministral 3 3B unlisted cache yields $0
    for (const slug of ["mistral-small-latest", "ministral-3b-2512"]) {
      const m = getModelWithPricing(slug)!;
      expect(m.model.supportsPromptCaching).toBe(false);
      expect(m.pricing.cachedInputReadPer1mUsd).toBeNull();
      const evalRes = evaluatePromptCachingLever(
        { monthlyRequests: 10_000, avgInputTokens: 4_000, repeatedPrefixShare: 0.8 },
        m,
      );
      expect(evalRes.savingsUsd).toBe(0);
    }

    // 5. Fireworks GLM-5.3 Flash verified cache read & Groq Maverick pricingConditions fix
    expect(getModelWithPricing("fireworks-glm-5.3-flash")?.pricing.cachedInputReadPer1mUsd).toBe(0.03);
    expect(MODEL_PRICING_REGISTRY["llama-4-maverick-17b-128e-instruct"]?.pricingConditions).toContain("$0.20/$0.60");
    expect(MODEL_PRICING_REGISTRY["llama-4-maverick-17b-128e-instruct"]?.pricingConditions).not.toContain("$0.05/$0.08");

    // 6. Caching uses post-trim effectiveInputTokens for Haiku 100K 5x threshold
    const haiku = getModelWithPricing("claude-haiku-5-5")!;
    const trimmedCache = evaluatePromptCachingLever(
      {
        monthlyRequests: 1_000,
        avgInputTokens: 110_000,
        repeatedPrefixShare: 0.5,
        tokenReductionShare: 0.2, // drops effective input to 88,000 <= 100K
      },
      haiku,
    );
    const untrimmedDirect = evaluatePromptCachingLever(
      {
        monthlyRequests: 1_000,
        avgInputTokens: 88_000,
        repeatedPrefixShare: 0.5,
      },
      haiku,
    );
    expect(trimmedCache.savingsUsd).toBeCloseTo(untrimmedDirect.savingsUsd, 6);
  });
});
