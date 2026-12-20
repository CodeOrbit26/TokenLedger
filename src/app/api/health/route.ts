import { NextResponse } from "next/server";
import { brandConfig } from "@/config/brand";
import { getIntegrationStatus } from "@/config/env";
import { PRICING_SNAPSHOT_DATE, PRICING_SNAPSHOT_ID } from "@/lib/catalog/pricing";
import { getSupabaseServerClientResult } from "@/lib/db/supabase-server";
import { logEvent } from "@/lib/logger";

type DatabaseHealthStatus =
  | "ok"
  | "unconfigured"
  | "partial"
  | "invalid_url"
  | "init_error"
  | "query_error";

export async function GET() {
  const startedAt = performance.now();
  const status = getIntegrationStatus();
  const { client: supabase, diagnostics } = getSupabaseServerClientResult();

  let dbStatus: DatabaseHealthStatus =
    diagnostics.state === "configured" ? "ok" : diagnostics.state;
  let dbReachable: boolean | null = null;
  let dbLatencyMs: number | null = null;
  let dbErrorCode: string | null = diagnostics.urlIssue ?? (
    diagnostics.state === "init_error" ? "init_error" : null
  );
  let dbMessage: string | null = diagnostics.safeMessage;

  if (supabase) {
    const dbStart = performance.now();
    try {
      const { error } = await supabase
        .from("pricing_providers")
        .select("provider_id")
        .limit(1);
      dbLatencyMs = Math.round((performance.now() - dbStart) * 100) / 100;
      if (error) {
        dbStatus = "query_error";
        dbReachable = false;
        dbErrorCode = error.code ?? "query_error";
        dbMessage =
          "Database connectivity check failed. Inspect server logs and Supabase schema/RLS status.";
        logEvent("error", "health_db_check_failed", {
          errorCode: error.code ?? null,
          errorMessage: error.message,
          hint: error.hint ?? null,
        });
      } else {
        dbStatus = "ok";
        dbReachable = true;
        dbErrorCode = null;
        dbMessage = null;
      }
    } catch (error) {
      dbLatencyMs = Math.round((performance.now() - dbStart) * 100) / 100;
      dbStatus = "query_error";
      dbReachable = false;
      dbErrorCode = error instanceof Error ? error.name : "network_error";
      dbMessage = "Database request failed before completing.";
      logEvent("error", "health_db_check_exception", {
        errorName: error instanceof Error ? error.name : "UnknownError",
        errorMessage: error instanceof Error ? error.message : String(error),
      });
    }
  } else if (diagnostics.state !== "unconfigured") {
    dbReachable = false;
  }

  const healthy = dbStatus === "ok" || dbStatus === "unconfigured";
  const totalDurationMs = Math.round((performance.now() - startedAt) * 100) / 100;

  return NextResponse.json(
    {
      ok: healthy,
      product: brandConfig.fullTitle,
      region: process.env.VERCEL_REGION ?? "local",
      pricingSnapshotId: PRICING_SNAPSHOT_ID,
      pricingSnapshotDate: PRICING_SNAPSHOT_DATE,
      database: {
        configured: status.supabaseConfigured,
        status: dbStatus,
        reachable: dbReachable,
        latencyMs: dbLatencyMs,
        urlPresent: diagnostics.urlPresent,
        serviceRoleKeyPresent: diagnostics.serviceRoleKeyPresent,
        urlValid: diagnostics.urlValid,
        errorCode: dbErrorCode,
        message: dbMessage,
      },
      integrations: status,
      responseTimeMs: totalDurationMs,
    },
    {
      status: healthy ? 200 : 503,
      headers: {
        "X-Response-Time-Ms": String(totalDurationMs),
        "Cache-Control": "no-store",
      },
    },
  );
}
