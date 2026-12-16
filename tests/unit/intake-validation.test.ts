import { beforeEach, describe, expect, it } from "vitest";
import { validateParsedIntakeJson } from "@/lib/ai/intake-parser";
import { BudgetExceededError } from "@/lib/errors";
import { PlainEnglishIntakeRequestSchema } from "@/lib/schemas/workload";
import {
  assertAndReserveAiBudget,
  resetSpendLedgerForTests,
} from "@/lib/security/spend-guard";

describe("AI Intake Validation & Spend Safety", () => {
  beforeEach(() => {
    resetSpendLedgerForTests();
  });

  it("parses valid LLM JSON output and normalizes unknown model slugs safely", () => {
    const raw = JSON.stringify({
      lines: [
        {
          label: "Support Chatbot",
          provider: "openai",
          modelSlug: "gpt-4-turbo-unknown-alias",
          monthlyRequests: 40000,
          avgInputTokens: 1200,
          avgOutputTokens: 350,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 0.55,
          batchEligibleShare: 0,
          inferredFields: ["avgInputTokens", "avgOutputTokens"],
        },
      ],
      notes: "Mapped GPT-4 alias to active catalog baseline.",
    });

    const parsed = validateParsedIntakeJson(raw);
    expect(parsed.lines).toHaveLength(1);
    expect(parsed.lines[0]?.provider).toBe("openai");
    expect(parsed.lines[0]?.inferredFields).toContain("modelSlug");
  });

  it("rejects malformed or out-of-range LLM JSON against the Zod schema", () => {
    const invalidJson = JSON.stringify({
      lines: [
        {
          label: "Broken Line",
          provider: "unknown-provider",
          modelSlug: "gpt-4o",
          monthlyRequests: -50,
          avgInputTokens: 0,
          avgOutputTokens: 100,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 2.5,
          batchEligibleShare: 0,
        },
      ],
    });

    expect(() => validateParsedIntakeJson(invalidJson)).toThrow();
  });

  it("enforces the 2,000 character plain-English input ceiling", () => {
    const oversized = "a".repeat(2001);
    const result = PlainEnglishIntakeRequestSchema.safeParse({
      description: oversized,
    });
    expect(result.success).toBe(false);
  });

  it("blocks AI intake calls once the $5.00/day safety spend cap is reached", async () => {
    // Reserve 1000 requests * $0.005 = $5.00
    for (let i = 0; i < 1000; i += 1) {
      await assertAndReserveAiBudget(0.005);
    }

    await expect(assertAndReserveAiBudget(0.005)).rejects.toThrow(
      BudgetExceededError,
    );
  });
});
