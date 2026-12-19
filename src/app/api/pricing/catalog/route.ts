import { NextResponse } from "next/server";
import { MODEL_CATALOGUE } from "@/lib/catalog/models";
import {
  INITIAL_PRICING_CHANGE_LOGS,
  MODEL_PRICING_REGISTRY,
  PRICING_SNAPSHOT_DATE,
  PRICING_SNAPSHOT_ID,
  PRICING_VERSION,
} from "@/lib/catalog/pricing";
import { PRICING_PROVIDERS, PRICING_SOURCES } from "@/lib/catalog/providers";

const CATALOG_ETAG = `W/"${PRICING_SNAPSHOT_ID}"`;
const CATALOG_CACHE_CONTROL =
  "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";

export async function GET(request?: Request) {
  const ifNoneMatch = request?.headers.get("if-none-match");
  if (ifNoneMatch && ifNoneMatch === CATALOG_ETAG) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: CATALOG_ETAG,
        "Cache-Control": CATALOG_CACHE_CONTROL,
      },
    });
  }

  return NextResponse.json(
    {
      snapshotId: PRICING_SNAPSHOT_ID,
      pricingVersion: PRICING_VERSION,
      effectiveDate: PRICING_SNAPSHOT_DATE,
      providers: PRICING_PROVIDERS,
      sources: PRICING_SOURCES,
      models: MODEL_CATALOGUE,
      snapshots: Object.values(MODEL_PRICING_REGISTRY),
      changeLogs: INITIAL_PRICING_CHANGE_LOGS,
    },
    {
      status: 200,
      headers: {
        ETag: CATALOG_ETAG,
        "Cache-Control": CATALOG_CACHE_CONTROL,
      },
    },
  );
}
