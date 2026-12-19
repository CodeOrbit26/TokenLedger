import { describe, expect, it } from "vitest";
import { getModelsForProvider, MODEL_CATALOGUE } from "@/lib/catalog/models";
import { validateCatalogModelSlugs } from "@/lib/reports/sample-workloads";
import {
  PROVIDER_VALUES,
  WorkloadLineSchema,
  WorkloadSubmissionSchema,
} from "@/lib/schemas/workload";

describe("Workload Form Validation, Catalog Providers & Missing Counts", () => {
  it("provides verified models across all 9 required providers without fabricated tiers", () => {
    expect(PROVIDER_VALUES).toHaveLength(9);

    for (const provider of PROVIDER_VALUES) {
      const models = getModelsForProvider(provider);
      expect(models.length).toBeGreaterThanOrEqual(2);
      const tiers = new Set(models.map((m) => m.tierClass));
      expect(tiers.has("flagship")).toBe(true);
      expect(tiers.has("mid_tier") || tiers.has("smallest")).toBe(true);
    }

    expect(MODEL_CATALOGUE.length).toBeGreaterThanOrEqual(30);
  });

  it("rejects missing or null token counts and request volumes", () => {
    const missingTokens = WorkloadLineSchema.safeParse({
      label: "Support Bot",
      provider: "openai",
      modelSlug: "gpt-4o",
      monthlyRequests: 40000,
      avgInputTokens: null,
      avgOutputTokens: null,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.5,
      batchEligibleShare: 0,
    });

    expect(missingTokens.success).toBe(false);
  });

  it("rejects invalid boundary values (negative requests, >100% cache share, empty label)", () => {
    const invalidLine = WorkloadLineSchema.safeParse({
      label: "",
      provider: "anthropic",
      modelSlug: "claude-opus-5-5",
      monthlyRequests: -10,
      avgInputTokens: 0,
      avgOutputTokens: -1,
      taskType: "code_generation",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 1.5,
      batchEligibleShare: -0.2,
    });

    expect(invalidLine.success).toBe(false);
    if (!invalidLine.success) {
      expect(invalidLine.error.issues.length).toBeGreaterThanOrEqual(4);
    }
  });

  it("validates multiple workloads independently and catches provider-model mismatches", () => {
    const validMulti = WorkloadSubmissionSchema.safeParse({
      intakeMode: "manual",
      lines: [
        {
          label: "Support Chat",
          provider: "anthropic",
          modelSlug: "claude-sonnet-5-5",
          monthlyRequests: 25000,
          avgInputTokens: 1500,
          avgOutputTokens: 400,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 0.5,
          batchEligibleShare: 0,
        },
        {
          label: "Nightly Summaries",
          provider: "google",
          modelSlug: "gemini-4-hydrogen",
          monthlyRequests: 10000,
          avgInputTokens: 3200,
          avgOutputTokens: 500,
          taskType: "summarisation",
          qualityRequirement: "cheapest_that_works",
          repeatedPrefixShare: 0.25,
          batchEligibleShare: 0.9,
        },
      ],
    });

    expect(validMulti.success).toBe(true);
    if (validMulti.success) {
      expect(validateCatalogModelSlugs(validMulti.data)).toHaveLength(0);
    }

    const mismatched = validateCatalogModelSlugs({
      intakeMode: "manual",
      lines: [
        {
          label: "Mismatched Provider Model",
          provider: "openai",
          modelSlug: "claude-sonnet-5-5",
          monthlyRequests: 1000,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 0,
          batchEligibleShare: 0,
          inferredFields: [],
        },
      ],
    });

    expect(mismatched.length).toBeGreaterThan(0);
  });
});
