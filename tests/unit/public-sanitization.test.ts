import { beforeEach, describe, expect, it } from "vitest";
import { RateLimitError } from "@/lib/errors";
import { generateOptimizationReport } from "@/lib/engine/optimization-engine";
import { toPublicReportProjection } from "@/lib/reports/sanitize";
import { DEMO_SUPPORT_SAAS_SUBMISSION } from "@/lib/reports/sample-workloads";
import {
  checkRateLimit,
  resetRateLimitsForTests,
} from "@/lib/security/rate-limit";

describe("Public Report Sanitization & Abuse Guards", () => {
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
});
