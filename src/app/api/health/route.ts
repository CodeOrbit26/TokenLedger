import { NextResponse } from "next/server";
import { brandConfig } from "@/config/brand";
import { getIntegrationStatus } from "@/config/env";
import { PRICING_SNAPSHOT_DATE } from "@/lib/catalog/pricing";

export async function GET() {
  const status = getIntegrationStatus();
  return NextResponse.json({
    ok: true,
    product: brandConfig.fullTitle,
    pricingSnapshotDate: PRICING_SNAPSHOT_DATE,
    integrations: status,
  });
}
