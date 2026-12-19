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
    expect(PRICING_SNAPSHOT_ID).toBe("snap_2026_12_19_v1");

    const dryRun = await runControlledPricingIngestion({
      nextSnapshots: next,
      previousSnapshots: prev,
      persist: false,
    });
    expect(dryRun.ok).toBe(true);
    expect(dryRun.changeLogsRecorded).toBeGreaterThanOrEqual(1);
  });
});
