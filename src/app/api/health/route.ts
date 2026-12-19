import { NextResponse } from "next/server";
import { brandConfig } from "@/config/brand";
import { getIntegrationStatus } from "@/config/env";
import { PRICING_SNAPSHOT_DATE, PRICING_SNAPSHOT_ID } from "@/lib/catalog/pricing";
import { getSupabaseServerClient } from "@/lib/db/supabase-server";

export async function GET() {
  const startedAt = performance.now();
  const status = getIntegrationStatus();
  let dbReachable: boolean | null = null;
  let dbLatencyMs: number | null = null;

  const supabase = getSupabaseServerClient();
  if (supabase) {
    const dbStart = performance.now();
    try {
      const { error } = await supabase
        .from("pricing_providers")
        .select("provider_id")
        .limit(1);
      dbLatencyMs = Math.round((performance.now() - dbStart) * 100) / 100;
      dbReachable = !error;
    } catch {
      dbLatencyMs = Math.round((performance.now() - dbStart) * 100) / 100;
      dbReachable = false;
    }
  }

  const totalDurationMs = Math.round((performance.now() - startedAt) * 100) / 100;

  return NextResponse.json(
    {
      ok: dbReachable !== false,
      product: brandConfig.fullTitle,
      region: process.env.VERCEL_REGION ?? "local",
      pricingSnapshotId: PRICING_SNAPSHOT_ID,
      pricingSnapshotDate: PRICING_SNAPSHOT_DATE,
      database: {
        configured: status.supabaseConfigured,
        reachable: dbReachable,
        latencyMs: dbLatencyMs,
      },
      integrations: status,
      responseTimeMs: totalDurationMs,
    },
    {
      status: dbReachable === false ? 503 : 200,
      headers: {
        "X-Response-Time-Ms": String(totalDurationMs),
        "Cache-Control": "no-store",
      },
    },
  );
}
