import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetServerEnvCache } from "@/config/env";
import { POST as intakePost } from "@/app/api/intake/parse/route";
import { parsePlainEnglishWorkload } from "@/lib/ai/intake-parser";
import { classifyIntakeHttpResponse } from "@/lib/intake/parse-response";
import { logEvent } from "@/lib/logger";
import { resetRateLimitsForTests } from "@/lib/security/rate-limit";
import {
  getUtcDailyAiSpendUsd,
  resetSpendLedgerForTests,
} from "@/lib/security/spend-guard";

const generateContentMock = vi.fn();
const recordEventMock = vi.fn();

vi.mock("@google/genai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@google/genai")>();
  return {
    ...actual,
    GoogleGenAI: class MockGoogleGenAI {
      models = { generateContent: generateContentMock };
      constructor(_opts: unknown) {
        void _opts;
      }
    },
  };
});

vi.mock("@/lib/db/report-repository", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/report-repository")>();
  return {
    ...actual,
    recordAiIntakeEvent: (...args: unknown[]) => recordEventMock(...args),
  };
});

const ORIGINAL_ENV = { ...process.env };
const VALID_SAMPLE_RESPONSE = {
  text: JSON.stringify({
    lines: [
      {
        label: "Support Chat",
        provider: "openai",
        modelSlug: "gpt-4o",
        monthlyRequests: 40000,
        avgInputTokens: null,
        avgOutputTokens: null,
        taskType: "chat",
        qualityRequirement: null,
        repeatedPrefixShare: null,
        batchEligibleShare: null,
        fieldProvenance: {
          label: "explicit",
          provider: "explicit",
          modelSlug: "explicit",
          monthlyRequests: "explicit",
          avgInputTokens: "missing",
          avgOutputTokens: "missing",
          taskType: "inferred",
          qualityRequirement: "missing",
          repeatedPrefixShare: "missing",
          batchEligibleShare: "missing",
        },
      },
    ],
    notes: "Extracted.",
  }),
  usageMetadata: {
    promptTokenCount: 500,
    candidatesTokenCount: 150,
    thoughtsTokenCount: 0,
  },
};

describe("Temporary Personal Gemini API Key — lifecycle, security & fallback", () => {
  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV };
    delete process.env.GEMINI_API_KEY;
    resetServerEnvCache();
    resetSpendLedgerForTests();
    resetRateLimitsForTests();
    generateContentMock.mockReset();
    recordEventMock.mockReset();
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    resetServerEnvCache();
    vi.restoreAllMocks();
  });

  it("never stores, logs, or returns the personal key on successful single-use request and charges $0 to shared cap", async () => {
    const sentinel = "AIzaPersonalKeySentinelNeverLeak12345";
    generateContentMock.mockResolvedValueOnce(VALID_SAMPLE_RESPONSE);

    const logSpy = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    const req = new NextRequest("http://localhost:3000/api/intake/parse", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        host: "localhost:3000",
        origin: "http://localhost:3000",
        "x-gemini-api-key": sentinel,
      },
      body: JSON.stringify({
        description: "We run 40,000 customer support chats monthly on GPT-4o.",
      }),
    });

    const res = await intakePost(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");

    const raw = await res.text();
    expect(raw).not.toContain(sentinel);
    const body = JSON.parse(raw) as {
      fallback: boolean;
      usedPersonalKey: boolean;
      attempts: number;
    };
    expect(body.fallback).toBe(false);
    expect(body.usedPersonalKey).toBe(true);
    expect(body.attempts).toBe(1);

    // DB telemetry event never contains key and records $0 against shared spend
    expect(recordEventMock).toHaveBeenCalledTimes(1);
    const dbPayload = JSON.stringify(recordEventMock.mock.calls[0]?.[0]);
    expect(dbPayload).not.toContain(sentinel);
    expect(recordEventMock.mock.calls[0]?.[0]?.estimatedCostUsd).toBe(0);
    expect(recordEventMock.mock.calls[0]?.[0]?.metadata?.keySource).toBe("personal");
    expect(await getUtcDailyAiSpendUsd()).toBe(0);

    // Logs never contain key
    const allLogs = [...logSpy.mock.calls, ...warnSpy.mock.calls].flat().join(" ");
    expect(allLogs).not.toContain(sentinel);
  });

  it("does not retry automatically when a personal key encounters HTTP 429 or 503", async () => {
    const rateErr = new Error("RESOURCE_EXHAUSTED: quota exceeded") as Error & {
      status?: number;
    };
    rateErr.status = 429;
    generateContentMock.mockRejectedValueOnce(rateErr);

    const result = await parsePlainEnglishWorkload(
      "We run 40,000 customer support chats monthly on GPT-4o.",
      { personalApiKey: "AIzaPersonalQuotaTestKey123456789", maxRetries: 2 },
    );

    expect(generateContentMock).toHaveBeenCalledTimes(1);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fallbackReason).toBe("RATE_LIMITED");
      expect(result.usedPersonalKey).toBe(true);
      expect(result.attempts).toBe(1);
    }
  });

  it("rejects invalid personal keys with safe redacted error and never echoes key characters", async () => {
    const sentinel = "AIzaBadPersonalKeySentinel999999";
    const err = new Error(`API_KEY_INVALID: ${sentinel}`) as Error & {
      status?: number;
    };
    err.status = 400;
    generateContentMock.mockRejectedValueOnce(err);

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const result = await parsePlainEnglishWorkload(
      "We run 10,000 classification calls nightly.",
      { personalApiKey: sentinel },
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fallbackReason).toBe("INVALID_KEY");
      expect(result.usedPersonalKey).toBe(true);
      expect(result.message).not.toContain(sentinel);
    }
    expect(generateContentMock).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls.flat().join(" ")).not.toContain(sentinel);
  });

  it("rejects keys passed in URL query parameters and blocks cross-site requests", async () => {
    const queryReq = new NextRequest(
      "http://localhost:3000/api/intake/parse?key=AIzaForbiddenQueryKey12345",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: "We run 40,000 customer support chats monthly on GPT-4o.",
        }),
      },
    );
    const queryRes = await intakePost(queryReq);
    expect(queryRes.status).toBe(400);

    const crossSiteReq = new NextRequest("http://localhost:3000/api/intake/parse", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        host: "localhost:3000",
        origin: "https://evil.example",
        "sec-fetch-site": "cross-site",
        "x-gemini-api-key": "AIzaCrossSiteSentinel12345678",
      },
      body: JSON.stringify({
        description: "We run 40,000 customer support chats monthly on GPT-4o.",
      }),
    });
    const crossSiteRes = await intakePost(crossSiteReq);
    expect(crossSiteRes.status).toBe(403);
    expect(generateContentMock).not.toHaveBeenCalled();
  });

  it("still enforces per-IP rate limiting on personal-key requests", async () => {
    generateContentMock.mockResolvedValue(VALID_SAMPLE_RESPONSE);

    let lastStatus = 200;
    for (let i = 0; i < 11; i += 1) {
      const req = new NextRequest("http://localhost:3000/api/intake/parse", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "203.0.113.55",
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "x-gemini-api-key": "AIzaRateLimitTestSentinel12345",
        },
        body: JSON.stringify({
          description: "We run 40,000 customer support chats monthly on GPT-4o.",
        }),
      });
      const res = await intakePost(req);
      lastStatus = res.status;
    }

    expect(lastStatus).toBe(429);
  });

  it("surfaces personal-key recovery option when shared Gemini returns RATE_LIMITED, BUDGET_EXCEEDED, AI_DISABLED, or PROVIDER_ERROR", () => {
    for (const reason of [
      "AI_DISABLED",
      "BUDGET_EXCEEDED",
      "RATE_LIMITED",
      "PROVIDER_ERROR",
      "TIMEOUT",
    ] as const) {
      const outcome = classifyIntakeHttpResponse({
        ok: true,
        status: 200,
        rawBody: JSON.stringify({
          fallback: true,
          fallbackReason: reason,
          usedPersonalKey: false,
          message: "Shared AI unavailable.",
        }),
      });
      expect(outcome.ok).toBe(false);
      if (!outcome.ok) {
        expect(outcome.alert.canUsePersonalKey).toBe(true);
      }
    }
  });

  it("redacts x-gemini-api-key headers and AIza strings in structured logger", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    logEvent("error", "test_redaction", {
      "x-gemini-api-key": "AIzaLoggerHeaderSentinel123456",
      nested: { note: "bad key AIzaLoggerBodySentinel1234567" },
    });
    const output = spy.mock.calls.flat().join(" ");
    expect(output).not.toContain("AIzaLoggerHeaderSentinel123456");
    expect(output).not.toContain("AIzaLoggerBodySentinel1234567");
    expect(output).toContain("[REDACTED]");
    expect(output).toContain("[REDACTED_KEY]");
  });
});
