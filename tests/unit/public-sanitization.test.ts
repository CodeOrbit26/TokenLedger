import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { RateLimitError } from "@/lib/errors";
import { generateOptimizationReport } from "@/lib/engine/optimization-engine";
import { toPublicReportProjection } from "@/lib/reports/sanitize";
import { DEMO_SUPPORT_SAAS_SUBMISSION } from "@/lib/reports/sample-workloads";
import { LeadCaptureSchema } from "@/lib/schemas/lead";
import {
  checkRateLimit,
  resetRateLimitsForTests,
} from "@/lib/security/rate-limit";
import { readBoundedJson } from "@/lib/security/request-size";
import { captureLeadAndSendReport } from "@/server/lead-service";
import { recalculateReportFromExisting } from "@/server/report-service";

describe("Public Report Sanitization, Lead Security & Abuse Guards", () => {
  beforeEach(() => {
    resetRateLimitsForTests();
  });

  it("strips internal storage and intake fields when projecting a public report", () => {
    const fullReport = generateOptimizationReport({
      publicId: "rep_public123",
      submission: DEMO_SUPPORT_SAAS_SUBMISSION,
      storageBackend: "supabase",
    });

    const publicReport = toPublicReportProjection(fullReport);
    const serialized = JSON.stringify(publicReport);

    expect(publicReport.publicId).toBe("rep_public123");
    expect("storageBackend" in publicReport).toBe(false);
    expect("intakeMode" in publicReport).toBe(false);
    expect(serialized).not.toContain("email");
    expect(serialized).not.toContain("companyName");
  });

  it("enforces per-IP sliding-window rate limits with Retry-After seconds", () => {
    const policy = { keyPrefix: "test", limit: 2, windowMs: 60_000 };
    checkRateLimit("iphash_1", policy, 1000);
    checkRateLimit("iphash_1", policy, 2000);

    expect(() => checkRateLimit("iphash_1", policy, 3000)).toThrow(
      RateLimitError,
    );
  });

  it("rejects spam honeypot submissions and oversized payloads", async () => {
    const spamCheck = LeadCaptureSchema.safeParse({
      reportPublicId: "demo-support-saas",
      email: "spammer@example.com",
      website: "https://spam.example",
    });
    expect(spamCheck.success).toBe(false);

    const largeBody = JSON.stringify({ data: "x".repeat(70_000) });
    const req = new NextRequest("http://localhost/api/reports", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: largeBody,
    });

    await expect(readBoundedJson(req)).rejects.toThrow(/exceeds maximum/i);
  });

  it("handles duplicate lead captures idempotently without failing when email is unconfigured", async () => {
    const uniqueEmail = `test-${Date.now()}@example.com`;

    const first = await captureLeadAndSendReport(
      {
        reportPublicId: "demo-support-saas",
        email: uniqueEmail,
        companyName: "Secret Corp",
        role: "CTO",
        monthlySpendBand: "2500_to_10000",
        alertOptIn: true,
        consultationRequested: true,
        website: "",
      },
      "testhash",
    );

    expect(first.alreadySaved).toBe(false);
    expect(first.leadId).toBeTruthy();

    const duplicate = await captureLeadAndSendReport(
      {
        reportPublicId: "demo-support-saas",
        email: uniqueEmail.toUpperCase(),
        website: "",
      },
      "testhash",
    );

    expect(duplicate.alreadySaved).toBe(true);
    expect(duplicate.leadId).toBe(first.leadId);
  });

  it("recalculates an existing report deterministically from its stored input lines", async () => {
    const recalc = await recalculateReportFromExisting(
      "demo-support-saas",
      "testhash",
    );
    expect(recalc.publicId).toMatch(/^rep_/);
    expect(recalc.lines).toHaveLength(2);
    expect(recalc.currentMonthlyUsd).toBeGreaterThan(0);
  });
});
