import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetServerEnvCache } from "@/config/env";
import { POST as intakePost } from "@/app/api/intake/parse/route";
import {
  classifyIntakeClientException,
  classifyIntakeHttpResponse,
} from "@/lib/intake/parse-response";
import { resetRateLimitsForTests } from "@/lib/security/rate-limit";

const parseMock = vi.fn();
const recordEventMock = vi.fn();

vi.mock("@/lib/ai/intake-parser", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/ai/intake-parser")>();
  return {
    ...actual,
    parsePlainEnglishWorkload: (...args: unknown[]) => parseMock(...args),
  };
});

vi.mock("@/lib/db/report-repository", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/report-repository")>();
  return {
    ...actual,
    recordAiIntakeEvent: (...args: unknown[]) => recordEventMock(...args),
  };
});

describe("Intake response classification & /api/intake/parse route resilience", () => {
  beforeEach(() => {
    resetServerEnvCache();
    resetRateLimitsForTests();
    parseMock.mockReset();
    recordEventMock.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("never masks non-JSON gateway/server errors as generic network errors", () => {
    const gatewayTimeout = classifyIntakeHttpResponse({
      ok: false,
      status: 504,
      rawBody: "<html>FUNCTION_INVOCATION_TIMEOUT</html>",
    });
    expect(gatewayTimeout.ok).toBe(false);
    if (!gatewayTimeout.ok) {
      expect(gatewayTimeout.alert.title).toBe("AI extraction timed out (HTTP 504)");
    }

    const serverHtml = classifyIntakeHttpResponse({
      ok: false,
      status: 500,
      rawBody: "Internal Server Error",
    });
    expect(serverHtml.ok).toBe(false);
    if (!serverHtml.ok) {
      expect(serverHtml.alert.title).toBe("Server error (HTTP 500)");
    }

    const rateLimit = classifyIntakeHttpResponse({
      ok: false,
      status: 429,
      rawBody: JSON.stringify({
        error: { code: "RATE_LIMIT_EXCEEDED", message: "Too many requests." },
      }),
    });
    expect(rateLimit.ok).toBe(false);
    if (!rateLimit.ok) {
      expect(rateLimit.alert.title).toBe("Rate limit reached");
      expect(rateLimit.alert.message).toBe("Too many requests.");
    }
  });

  it("maps fallback reasons to distinct actionable alerts while preserving AI_DISABLED copy", () => {
    const cases = [
      { reason: "AI_DISABLED", expectedTitle: "Manual workload entry ready" },
      { reason: "TIMEOUT", expectedTitle: "AI extraction timed out" },
      { reason: "BUDGET_EXCEEDED", expectedTitle: "Daily AI extraction limit reached" },
      { reason: "INVALID_OUTPUT", expectedTitle: "Could not parse AI output" },
      { reason: "PROVIDER_ERROR", expectedTitle: "AI extraction service unavailable" },
    ] as const;

    for (const c of cases) {
      const outcome = classifyIntakeHttpResponse({
        ok: true,
        status: 200,
        rawBody: JSON.stringify({
          fallback: true,
          fallbackReason: c.reason,
          message: "Details here.",
        }),
      });
      expect(outcome.ok).toBe(false);
      if (!outcome.ok) {
        expect(outcome.alert.title).toBe(c.expectedTitle);
      }
    }
  });

  it("distinguishes AbortError timeout from real network failure", () => {
    const abortErr = new Error("aborted");
    abortErr.name = "AbortError";
    expect(classifyIntakeClientException(abortErr).title).toBe(
      "AI extraction timed out",
    );
    expect(
      classifyIntakeClientException(new TypeError("Failed to fetch")).title,
    ).toBe("Connection error — manual mode ready");
  });

  it("does not fail a successful Gemini parse when telemetry event logging fails", async () => {
    parseMock.mockResolvedValueOnce({
      ok: true,
      estimatedCostUsd: 0.0004,
      attempts: 1,
      data: {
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
        notes: "Parsed.",
      },
    });
    recordEventMock.mockRejectedValueOnce(new Error("transient DB insert error"));

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const req = new NextRequest("http://localhost:3000/api/intake/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        description: "We run 40,000 customer support chats monthly on GPT-4o.",
      }),
    });

    const res = await intakePost(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { fallback: boolean; lines: unknown[] };
    expect(body.fallback).toBe(false);
    expect(body.lines).toHaveLength(1);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it("returns 400 VALIDATION_ERROR for short input without invoking Gemini", async () => {
    const req = new NextRequest("http://localhost:3000/api/intake/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description: "too short" }),
    });
    const res = await intakePost(req);
    expect(res.status).toBe(400);
    expect(parseMock).not.toHaveBeenCalled();
  });
});
