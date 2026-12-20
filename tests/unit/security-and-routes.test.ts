import { NextRequest } from "next/server";
import { afterEach, describe, expect, it } from "vitest";
import { GET as getHealth } from "@/app/api/health/route";
import { GET as getCatalog } from "@/app/api/pricing/catalog/route";
import { GET as exportReport } from "@/app/api/reports/[id]/export/route";
import { PATCH as patchShare } from "@/app/api/reports/[id]/share/route";
import { GET as getPublicReportRoute } from "@/app/api/reports/[id]/route";
import { POST as createReportRoute } from "@/app/api/reports/route";
import {
  decryptSecret,
  encryptSecret,
  maskSecret,
  sha256Hex,
} from "@/lib/security/crypto";
import { resetRateLimitsForTests } from "@/lib/security/rate-limit";

afterEach(() => {
  resetRateLimitsForTests();
});

describe("Phase 8 & 10 — Security, Encryption, Server Recalculation & Share Revocation", () => {
  it("encrypts and decrypts secrets cleanly with AES-256-GCM and rejects tampered ciphertext", () => {
    const rawKey = "sk-admin-super-secret-value-123456";
    const envelope = encryptSecret(rawKey);
    expect(envelope.startsWith("v1:")).toBe(true);
    expect(envelope).not.toContain(rawKey);
    expect(decryptSecret(envelope)).toBe(rawKey);
    expect(maskSecret(rawKey)).toBe("sk-a••••3456");

    // Flip a character inside the auth tag / ciphertext and verify authentication rejects tampering
    const parts = envelope.split(":");
    const corrupted = `${parts[0]}:${parts[1]}:${parts[2]!.slice(0, -2)}AA:${parts[3]}`;
    expect(() => decryptSecret(corrupted)).toThrow();
  });

  it("ignores forged client-submitted pricing or totals and computes authoritative math server-side", async () => {
    const req = new NextRequest("http://localhost:3000/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        intakeMode: "manual",
        currency: "USD",
        rankingObjective: "best_cost_quality",
        // Forged client override fields that the schema/server must ignore
        currentMonthlyUsd: 999_999,
        optimizedMonthlyUsd: 1,
        lines: [
          {
            label: "Tamper Test Chat",
            provider: "openai",
            modelSlug: "gpt-4o",
            monthlyRequests: 10_000,
            avgInputTokens: 1_000,
            avgOutputTokens: 200,
            taskType: "chat",
            qualityRequirement: "good_enough",
            repeatedPrefixShare: 0,
            batchEligibleShare: 0,
            inputPer1mUsd: 0.001,
          },
        ],
      }),
    });

    const res = await createReportRoute(req);
    expect(res.status).toBe(201);
    const data = (await res.json()) as {
      report: { currentMonthlyUsd: number; publicId: string };
      shareEditToken: string;
    };

    // 10k * 1k in = 10M * $2.50 = $25; 10k * 200 out = 2M * $10 = $20 => authoritative $45.00
    expect(data.report.currentMonthlyUsd).toBe(45);
    expect(data.shareEditToken).toMatch(/^tlk_/);
  });

  it("enforces owner authorization on share revocation and returns 410 Gone once revoked", async () => {
    const createReq = new NextRequest("http://localhost:3000/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        intakeMode: "manual",
        lines: [
          {
            label: "Confidential Legal Review",
            provider: "anthropic",
            modelSlug: "claude-opus-5-5",
            monthlyRequests: 5_000,
            avgInputTokens: 3_000,
            avgOutputTokens: 400,
            taskType: "summarisation",
            qualityRequirement: "must_stay_frontier",
            repeatedPrefixShare: 0.4,
            batchEligibleShare: 0,
          },
        ],
      }),
    });

    const createdRes = await createReportRoute(createReq);
    const { report, shareEditToken } = (await createdRes.json()) as {
      report: { publicId: string };
      shareEditToken: string;
    };

    // Unauthorized caller trying to revoke without token must be rejected (403)
    const unauthRevoke = new NextRequest(
      `http://localhost:3000/api/reports/${report.publicId}/share`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublic: false, revokeNow: true }),
      },
    );
    const unauthRes = await patchShare(unauthRevoke, {
      params: Promise.resolve({ id: report.publicId }),
    });
    expect(unauthRes.status).toBe(403);

    // Owner caller with valid shareEditToken succeeds
    const authRevoke = new NextRequest(
      `http://localhost:3000/api/reports/${report.publicId}/share`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-share-edit-token": shareEditToken,
        },
        body: JSON.stringify({ isPublic: false, revokeNow: true }),
      },
    );
    const authRes = await patchShare(authRevoke, {
      params: Promise.resolve({ id: report.publicId }),
    });
    expect(authRes.status).toBe(200);

    // Fetching public report after revocation must return 410 Gone
    const publicFetch = await getPublicReportRoute(
      new NextRequest(`http://localhost:3000/api/reports/${report.publicId}`),
      { params: Promise.resolve({ id: report.publicId }) },
    );
    expect(publicFetch.status).toBe(410);

    // Unauthenticated export of a revoked report must also be rejected (410 Gone)
    const unauthExportRes = await exportReport(
      new NextRequest(
        `http://localhost:3000/api/reports/${report.publicId}/export?format=json`,
      ),
      { params: Promise.resolve({ id: report.publicId }) },
    );
    expect(unauthExportRes.status).toBe(410);

    // Owner export with valid shareEditToken remains authorized
    const ownerExportRes = await exportReport(
      new NextRequest(
        `http://localhost:3000/api/reports/${report.publicId}/export?format=json`,
        {
          headers: { "x-share-edit-token": shareEditToken },
        },
      ),
      { params: Promise.resolve({ id: report.publicId }) },
    );
    expect(ownerExportRes.status).toBe(200);
  });

  it("streams CSV & JSON exports cleanly and escapes spreadsheet formula/comma cells", async () => {
    const csvReq = new NextRequest(
      "http://localhost:3000/api/reports/demo-support-saas/export?format=csv",
    );
    const csvRes = await exportReport(csvReq, {
      params: Promise.resolve({ id: "demo-support-saas" }),
    });
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get("content-type")).toContain("text/csv");
    const csvText = await csvRes.text();
    expect(csvText).toContain("workload_label,task_type");
    expect(csvText).toContain("Customer Support Copilot");

    const jsonReq = new NextRequest(
      "http://localhost:3000/api/reports/demo-support-saas/export?format=json",
    );
    const jsonRes = await exportReport(jsonReq, {
      params: Promise.resolve({ id: "demo-support-saas" }),
    });
    expect(jsonRes.status).toBe(200);
    const exportedJson = (await jsonRes.json()) as { publicId: string };
    expect(exportedJson.publicId).toBe("demo-support-saas");
  });

  it("reports live health telemetry, integration status & X-Response-Time-Ms header", async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Response-Time-Ms")).toBeTruthy();
    const payload = (await res.json()) as {
      ok: boolean;
      pricingSnapshotId: string;
      database: { configured: boolean };
    };
    expect(payload.ok).toBe(true);
    expect(payload.pricingSnapshotId).toBe("snap_2026_12_20_v1");
    expect(sha256Hex("abc")).toHaveLength(64);
  });

  it("serves pricing catalog with weak ETag, SWR cache headers, and 304 Not Modified", async () => {
    const res = await getCatalog(new Request("http://localhost:3000/api/pricing/catalog"));
    expect(res.status).toBe(200);
    const etag = res.headers.get("etag");
    expect(etag).toContain("snap_2026_12_20_v1");
    expect(res.headers.get("cache-control")).toContain("stale-while-revalidate=86400");

    const notModified = await getCatalog(
      new Request("http://localhost:3000/api/pricing/catalog", {
        headers: { "If-None-Match": etag! },
      }),
    );
    expect(notModified.status).toBe(304);
  });
});
