import { NextRequest, NextResponse } from "next/server";
import { runControlledPricingIngestion } from "@/lib/catalog/ingestion";
import { PRICING_VERSION } from "@/lib/catalog/pricing";
import { logEvent } from "@/lib/logger";

export async function POST(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization");

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json(
      { error: "Unauthorized pricing refresh trigger." },
      { status: 401 },
    );
  }

  // In production without CRON_SECRET, only allow explicit validation-only or disallow anonymous writes
  const isProd = process.env.NODE_ENV === "production";
  if (isProd && !cronSecret) {
    return NextResponse.json(
      {
        error:
          "CRON_SECRET must be configured before invoking pricing ingestion in production.",
      },
      { status: 503 },
    );
  }

  try {
    const result = await runControlledPricingIngestion({
      persist: true,
      reason: "Scheduled or manual controlled catalog verification run",
    });

    logEvent("info", "api.pricing.refresh", {
      ok: result.ok,
      snapshotId: result.snapshotId,
      pricingVersion: result.pricingVersion,
      storageBackend: result.storageBackend,
      snapshotsPersisted: result.snapshotsPersisted,
    });

    const statusCode = result.ok
      ? 200
      : result.storageBackend === "supabase"
        ? 502
        : 422;

    return NextResponse.json(result, {
      status: statusCode,
    });
  } catch (error) {
    logEvent("error", "api.pricing.refresh.failed", {
      pricingVersion: PRICING_VERSION,
      error: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json(
      { error: "Pricing verification ingestion failed." },
      { status: 500 },
    );
  }
}
