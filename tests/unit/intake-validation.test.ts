import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getIntegrationStatus, resetServerEnvCache } from "@/config/env";
import {
  DEFAULT_GEMINI_INTAKE_MODEL,
  INTAKE_RESPONSE_SCHEMA,
  createGeminiAdapter,
  parsePlainEnglishWorkload,
  validateParsedIntakeJson,
  type IntakeClientAdapter,
} from "@/lib/ai/intake-parser";
import { BudgetExceededError } from "@/lib/errors";
import { PlainEnglishIntakeRequestSchema } from "@/lib/schemas/workload";
import {
  assertAndReserveAiBudget,
  resetSpendLedgerForTests,
} from "@/lib/security/spend-guard";

const generateContentMock = vi.fn();
const googleGenAiCtorMock = vi.fn();

vi.mock("@google/genai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@google/genai")>();
  return {
    ...actual,
    GoogleGenAI: class MockGoogleGenAI {
      models = { generateContent: generateContentMock };
      constructor(opts: unknown) {
        googleGenAiCtorMock(opts);
      }
    },
  };
});

const FULL_EXPLICIT_PROVENANCE = {
  label: "explicit",
  provider: "inferred",
  modelSlug: "inferred",
  monthlyRequests: "explicit",
  avgInputTokens: "missing",
  avgOutputTokens: "missing",
  taskType: "inferred",
  qualityRequirement: "missing",
  repeatedPrefixShare: "missing",
  batchEligibleShare: "missing",
} as const;

const ORIGINAL_ENV = { ...process.env };

describe("AI Intake Validation, Gemini SDK Adapter, Provenance, Retries & Spend Safety", () => {
  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV };
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_INTAKE_MODEL;
    resetServerEnvCache();
    resetSpendLedgerForTests();
    generateContentMock.mockReset();
    googleGenAiCtorMock.mockReset();
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    resetServerEnvCache();
  });

  it("preserves explicit, inferred, and missing field provenance without inventing token counts", () => {
    const raw = JSON.stringify({
      lines: [
        {
          label: "Customer Support Bot",
          provider: "openai",
          modelSlug: "gpt-4o",
          monthlyRequests: 40000,
          avgInputTokens: null,
          avgOutputTokens: null,
          taskType: "chat",
          qualityRequirement: null,
          repeatedPrefixShare: null,
          batchEligibleShare: null,
          fieldProvenance: FULL_EXPLICIT_PROVENANCE,
        },
      ],
      notes: "Token counts were not stated and remain missing.",
    });

    const parsed = validateParsedIntakeJson(raw);
    expect(parsed.lines).toHaveLength(1);
    const line = parsed.lines[0]!;
    expect(line.monthlyRequests).toBe(40000);
    expect(line.avgInputTokens).toBeNull();
    expect(line.avgOutputTokens).toBeNull();
    expect(line.fieldProvenance.monthlyRequests).toBe("explicit");
    expect(line.fieldProvenance.modelSlug).toBe("inferred");
    expect(line.fieldProvenance.avgInputTokens).toBe("missing");
    expect(line.fieldProvenance.avgOutputTokens).toBe("missing");
  });

  it("normalizes unknown model aliases to provider baseline and marks modelSlug as inferred", () => {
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
          fieldProvenance: {
            ...FULL_EXPLICIT_PROVENANCE,
            avgInputTokens: "explicit",
            avgOutputTokens: "explicit",
          },
        },
      ],
      notes: "",
    });

    const parsed = validateParsedIntakeJson(raw);
    expect(parsed.lines[0]?.provider).toBe("openai");
    expect(parsed.lines[0]?.modelSlug).not.toBe("gpt-4-turbo-unknown-alias");
    expect(parsed.lines[0]?.fieldProvenance.modelSlug).toBe("inferred");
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
          fieldProvenance: FULL_EXPLICIT_PROVENANCE,
        },
      ],
    });

    expect(() => validateParsedIntakeJson(invalidJson)).toThrow();
  });

  it("returns AI_DISABLED cleanly when GEMINI_API_KEY is unset and exposes only boolean status", async () => {
    const status = getIntegrationStatus();
    expect(status.geminiConfigured).toBe(false);
    expect("openaiConfigured" in status).toBe(false);

    const result = await parsePlainEnglishWorkload(
      "We process 40,000 support conversations monthly.",
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fallbackReason).toBe("AI_DISABLED");
      expect(result.attempts).toBe(0);
    }
    expect(generateContentMock).not.toHaveBeenCalled();
  });

  it("calls the official Google Gemini SDK with structured JSON schema and usage accounting", async () => {
    process.env.GEMINI_API_KEY = "AIzaTestFakeKey1234567890";
    resetServerEnvCache();

    expect(getIntegrationStatus().geminiConfigured).toBe(true);

    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        lines: [
          {
            label: "Support Bot",
            provider: "openai",
            modelSlug: "gpt-4o",
            monthlyRequests: 40000,
            avgInputTokens: null,
            avgOutputTokens: null,
            taskType: "chat",
            qualityRequirement: null,
            repeatedPrefixShare: null,
            batchEligibleShare: null,
            fieldProvenance: FULL_EXPLICIT_PROVENANCE,
          },
        ],
        notes: "Missing token counts left null.",
      }),
      usageMetadata: {
        promptTokenCount: 1000,
        candidatesTokenCount: 200,
        thoughtsTokenCount: 0,
      },
    });

    const result = await parsePlainEnglishWorkload(
      "We run 40,000 customer support chats a month on GPT-4o.",
    );

    expect(result.ok).toBe(true);
    expect(googleGenAiCtorMock).toHaveBeenCalledWith({
      apiKey: "AIzaTestFakeKey1234567890",
    });
    expect(generateContentMock).toHaveBeenCalledTimes(1);
    const callArgs = generateContentMock.mock.calls[0]?.[0] as {
      model: string;
      contents: string;
      config: {
        responseMimeType: string;
        responseSchema: unknown;
        thinkingConfig: { thinkingBudget: number };
        abortSignal: AbortSignal;
      };
    };
    expect(callArgs.model).toBe(DEFAULT_GEMINI_INTAKE_MODEL);
    expect(callArgs.config.responseMimeType).toBe("application/json");
    expect(callArgs.config.responseSchema).toBe(INTAKE_RESPONSE_SCHEMA);
    expect(callArgs.config.thinkingConfig.thinkingBudget).toBe(0);
    expect(callArgs.config.abortSignal).toBeInstanceOf(AbortSignal);

    if (result.ok) {
      expect(result.attempts).toBe(1);
      // 1000/1M * $0.30 + 200/1M * $2.50 = 0.0003 + 0.0005 = 0.0008
      expect(result.estimatedCostUsd).toBeCloseTo(0.0008, 6);
    }
  });

  it("fails cleanly without retrying on invalid GEMINI_API_KEY (400/403) and redacts keys in logs", async () => {
    process.env.GEMINI_API_KEY = "AIzaInvalidKeySentinel123456";
    resetServerEnvCache();

    const authErr = new Error(
      "API key not valid: AIzaInvalidKeySentinel123456?key=AIzaInvalidKeySentinel123456",
    ) as Error & { status?: number };
    authErr.status = 400;
    generateContentMock.mockRejectedValueOnce(authErr);

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const result = await parsePlainEnglishWorkload(
      "We run 10,000 classification calls nightly.",
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fallbackReason).toBe("PROVIDER_ERROR");
      expect(result.attempts).toBe(1);
      expect(result.message).not.toContain("AIzaInvalidKeySentinel123456");
    }
    expect(generateContentMock).toHaveBeenCalledTimes(1);
    const logged = warnSpy.mock.calls.flat().join(" ");
    expect(logged).not.toContain("AIzaInvalidKeySentinel123456");
    expect(logged).toContain("[REDACTED_KEY]");
    warnSpy.mockRestore();
  });

  it("exposes createGeminiAdapter cleanly for custom model overrides", async () => {
    generateContentMock.mockResolvedValueOnce({
      text: "{}",
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 },
    });
    const adapter = createGeminiAdapter("AIzaCustomTestKey9999999");
    const res = await adapter.complete({
      model: "gemini-2.5-flash",
      systemPrompt: "sys",
      userPrompt: "usr",
      signal: AbortSignal.timeout(5000),
    });
    expect(res.content).toBe("{}");
    expect(res.promptTokens).toBe(10);
    expect(res.completionTokens).toBe(5);
  });

  it("handles LLM timeouts gracefully and falls back without crashing", async () => {
    const timeoutAdapter: IntakeClientAdapter = {
      async complete() {
        const err = new Error("Request aborted due to timeout");
        err.name = "TimeoutError";
        throw err;
      },
    };

    const result = await parsePlainEnglishWorkload(
      "We run 40k support chats per month on GPT-4o.",
      { adapter: timeoutAdapter, maxRetries: 1 },
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fallbackReason).toBe("TIMEOUT");
      expect(result.attempts).toBe(1);
    }
  });

  it("retries once on transient provider error and falls back cleanly if retries exhaust", async () => {
    let calls = 0;
    const flakyAdapter: IntakeClientAdapter = {
      async complete() {
        calls += 1;
        if (calls === 1) {
          const err = new Error("Upstream 503") as Error & { status?: number };
          err.status = 503;
          throw err;
        }
        return {
          content: JSON.stringify({
            lines: [
              {
                label: "Ticket Classifier",
                provider: "openai",
                modelSlug: "gpt-4o",
                monthlyRequests: 200000,
                avgInputTokens: null,
                avgOutputTokens: null,
                taskType: "classification_extraction",
                qualityRequirement: null,
                repeatedPrefixShare: null,
                batchEligibleShare: 0.9,
                fieldProvenance: {
                  ...FULL_EXPLICIT_PROVENANCE,
                  batchEligibleShare: "inferred",
                },
              },
            ],
            notes: "",
          }),
          promptTokens: 400,
          completionTokens: 200,
        };
      },
    };

    const recovered = await parsePlainEnglishWorkload(
      "We classify 200k tickets every night on GPT-4o.",
      { adapter: flakyAdapter, maxRetries: 1 },
    );
    expect(recovered.ok).toBe(true);
    if (recovered.ok) {
      expect(recovered.attempts).toBe(2);
    }

    const alwaysFailingAdapter: IntakeClientAdapter = {
      async complete() {
        const err = new Error("Upstream 502") as Error & { status?: number };
        err.status = 502;
        throw err;
      },
    };

    const failed = await parsePlainEnglishWorkload(
      "We classify 200k tickets every night on GPT-4o.",
      { adapter: alwaysFailingAdapter, maxRetries: 1 },
    );
    expect(failed.ok).toBe(false);
    if (!failed.ok) {
      expect(failed.fallbackReason).toBe("PROVIDER_ERROR");
      expect(failed.attempts).toBe(2);
    }
  });

  it("enforces the 2,000 character plain-English input ceiling", () => {
    const oversized = "a".repeat(2001);
    const result = PlainEnglishIntakeRequestSchema.safeParse({
      description: oversized,
    });
    expect(result.success).toBe(false);
  });

  it("blocks AI intake calls once the $5.00/day safety spend cap is reached", async () => {
    for (let i = 0; i < 1000; i += 1) {
      await assertAndReserveAiBudget(0.005);
    }

    await expect(assertAndReserveAiBudget(0.005)).rejects.toThrow(
      BudgetExceededError,
    );
  });
});
