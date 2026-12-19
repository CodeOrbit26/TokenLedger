import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as createReportRoute } from "@/app/api/reports/route";
import {
  MODEL_PRICING_REGISTRY,
  PRICING_PROVIDERS,
  PRICING_SOURCES,
} from "@/lib/catalog";
import { WorkloadSubmissionSchema } from "@/lib/schemas/workload";
import { resetRateLimitsForTests } from "@/lib/security/rate-limit";

const mockSupabaseState = vi.hoisted(() => ({
  client: null as unknown,
}));

vi.mock("@/lib/db/supabase-server", () => ({
  getSupabaseServerClient: () => mockSupabaseState.client,
}));

import { runControlledPricingIngestion } from "@/lib/catalog/ingestion";

const migrationsDir = path.join(process.cwd(), "supabase", "migrations");

describe("Migration Blockers — Multi-Currency Reports & Pricing Source FK Integrity", () => {
  beforeEach(() => {
    mockSupabaseState.client = null;
    delete process.env.VERCEL;
    resetRateLimitsForTests();
  });

  afterEach(() => {
    mockSupabaseState.client = null;
    delete process.env.VERCEL;
  });

  it("accepts USD, EUR, GBP, and INR report persistence and rejects invalid currencies", async () => {
    const baseLine = {
      label: "Support Chat",
      provider: "openai" as const,
      modelSlug: "gpt-4o",
      monthlyRequests: 10_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 200,
      taskType: "chat" as const,
      qualityRequirement: "good_enough" as const,
      repeatedPrefixShare: 0.25,
      batchEligibleShare: 0,
      inferredFields: [],
    };

    for (const currency of ["USD", "EUR", "GBP", "INR"] as const) {
      const parsed = WorkloadSubmissionSchema.safeParse({
        intakeMode: "manual",
        currency,
        lines: [baseLine],
      });
      expect(parsed.success).toBe(true);

      const res = await createReportRoute(
        new NextRequest("http://localhost:3000/api/reports", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-forwarded-for": `198.51.100.${["USD", "EUR", "GBP", "INR"].indexOf(currency) + 1}`,
          },
          body: JSON.stringify({
            intakeMode: "manual",
            currency,
            lines: [baseLine],
          }),
        }),
      );
      expect(res.status).toBe(201);
      const body = (await res.json()) as { report: { currency: string } };
      expect(body.report.currency).toBe(currency);
    }

    for (const invalidCurrency of ["JPY", "CAD", "XYZ", ""]) {
      const parsed = WorkloadSubmissionSchema.safeParse({
        intakeMode: "manual",
        currency: invalidCurrency,
        lines: [baseLine],
      });
      expect(parsed.success).toBe(false);

      const res = await createReportRoute(
        new NextRequest("http://localhost:3000/api/reports", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-forwarded-for": "198.51.100.99",
          },
          body: JSON.stringify({
            intakeMode: "manual",
            currency: invalidCurrency,
            lines: [baseLine],
          }),
        }),
      );
      expect(res.status).toBe(400);
    }

    const sql2 = fs.readFileSync(
      path.join(migrationsDir, "202612190002_allow_multicurrency_reports.sql"),
      "utf8",
    );
    expect(sql2).toContain("check (currency in ('USD', 'EUR', 'GBP', 'INR'))");
  });

  it("ensures all 9 providers have matching SQL pricing_sources and honest carry-forward provenance", () => {
    expect(PRICING_PROVIDERS).toHaveLength(9);
    expect(PRICING_SOURCES).toHaveLength(9);

    const sourceIds = new Set(PRICING_SOURCES.map((s) => s.sourceId));
    for (const snap of Object.values(MODEL_PRICING_REGISTRY)) {
      expect(sourceIds.has(snap.sourceId)).toBe(true);
    }

    const sql1 = fs.readFileSync(
      path.join(
        migrationsDir,
        "202612190001_verified_pricing_and_security.sql",
      ),
      "utf8",
    );
    const sql3 = fs.readFileSync(
      path.join(migrationsDir, "202612190003_pricing_sources_fk_integrity.sql"),
      "utf8",
    );
    const combinedSql = `${sql1}\n${sql3}`;

    for (const source of PRICING_SOURCES) {
      expect(combinedSql).toContain(`'${source.sourceId}'`);
      if (source.providerId === "google" || source.providerId === "groq") {
        expect(source.verificationMethod).toBe("official_docs_verified");
        expect(source.lastCheckedAt).toBe("2026-12-19T06:00:00Z");
      } else {
        expect(source.verificationMethod).toBe("controlled_ingestion");
        expect(source.lastCheckedAt).toBe("2026-12-17T05:00:00Z");
        expect(sql3).toContain(`'${source.sourceId}'`);
      }
    }

    // Confirm carry-forward migration never overwrites existing records and never marks them newly verified
    expect(sql3).toContain("on conflict (source_id) do nothing");
    expect(sql3).not.toContain("'official_docs_verified'");
  });

  it("upserts pricing_sources before pricing_snapshots with ignoreDuplicates so existing snapshots stay intact", async () => {
    const callOrder: string[] = [];
    const optionsSeen: Record<string, unknown> = {};
    const insertedSources: Array<{ source_id: string }> = [];
    const insertedSnapshots: Array<{ source_id: string }> = [];

    mockSupabaseState.client = {
      from: (table: string) => ({
        upsert: async (rows: Array<{ source_id: string }>, opts: unknown) => {
          callOrder.push(table);
          optionsSeen[table] = opts;
          if (table === "pricing_sources") {
            insertedSources.push(...rows);
          }
          if (table === "pricing_snapshots") {
            const available = new Set(insertedSources.map((s) => s.source_id));
            const fkMissing = rows.filter((r) => !available.has(r.source_id));
            if (fkMissing.length > 0) {
              return { error: { message: "23503 foreign key violation" } };
            }
            insertedSnapshots.push(...rows);
          }
          return { error: null };
        },
      }),
    };

    const result = await runControlledPricingIngestion({
      previousSnapshots: {},
      persist: true,
    });

    expect(result.ok).toBe(true);
    expect(result.storageBackend).toBe("supabase");
    expect(callOrder).toEqual(["pricing_sources", "pricing_snapshots"]);
    expect(optionsSeen.pricing_sources).toEqual({
      onConflict: "source_id",
      ignoreDuplicates: true,
    });
    expect(optionsSeen.pricing_snapshots).toEqual({
      onConflict: "snapshot_id,model_slug",
      ignoreDuplicates: true,
    });
    expect(insertedSources).toHaveLength(9);
    expect(insertedSnapshots.length).toBe(
      Object.keys(MODEL_PRICING_REGISTRY).length,
    );
  });

  it("reports Supabase errors explicitly and never silently falls back to local storage", async () => {
    // 1. Failure on pricing_sources upsert
    mockSupabaseState.client = {
      from: (table: string) => ({
        upsert: async () => ({
          error:
            table === "pricing_sources"
              ? { message: "permission denied for table pricing_sources" }
              : null,
        }),
      }),
    };
    const sourceFail = await runControlledPricingIngestion({ persist: true });
    expect(sourceFail.ok).toBe(false);
    expect(sourceFail.storageBackend).toBe("supabase");
    expect(sourceFail.snapshotsPersisted).toBe(0);
    expect(sourceFail.errors[0]).toContain("pricing_sources");

    // 2. Failure on pricing_snapshots upsert
    mockSupabaseState.client = {
      from: (table: string) => ({
        upsert: async () => ({
          error:
            table === "pricing_snapshots"
              ? { message: "23503 fk violation" }
              : null,
        }),
      }),
    };
    const snapFail = await runControlledPricingIngestion({ persist: true });
    expect(snapFail.ok).toBe(false);
    expect(snapFail.storageBackend).toBe("supabase");
    expect(snapFail.errors[0]).toContain("pricing_snapshots");

    // 3. Failure on pricing_change_logs upsert
    const nextSnapshots = {
      ...MODEL_PRICING_REGISTRY,
      "mistral-large-4": {
        ...MODEL_PRICING_REGISTRY["mistral-large-4"]!,
        snapshotId: "snap_2026_12_20_test",
        pricingVersion: "2026-12-20.v1",
        inputPer1mUsd: 0.65,
      },
    };
    mockSupabaseState.client = {
      from: (table: string) => ({
        upsert: async () => ({
          error:
            table === "pricing_change_logs"
              ? { message: "disk full on audit log" }
              : null,
        }),
      }),
    };
    const logFail = await runControlledPricingIngestion({
      previousSnapshots: MODEL_PRICING_REGISTRY,
      nextSnapshots,
      persist: true,
    });
    expect(logFail.ok).toBe(false);
    expect(logFail.storageBackend).toBe("supabase");
    expect(logFail.errors[0]).toContain("pricing_change_logs");

    // 4. Unconfigured Supabase in Vercel production must never fall back to /tmp local file
    mockSupabaseState.client = null;
    process.env.VERCEL = "1";
    const prodUnconfigured = await runControlledPricingIngestion({
      persist: true,
    });
    expect(prodUnconfigured.ok).toBe(false);
    expect(prodUnconfigured.storageBackend).toBe("validation_only");
    expect(prodUnconfigured.errors[0]).toMatch(/production/i);
  });
});
