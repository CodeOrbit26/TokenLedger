import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorToResponse, ValidationError } from "@/lib/errors";
import { syncProviderUsageReadOnly } from "@/lib/providers/usage-sync";
import { PROVIDER_VALUES } from "@/lib/schemas/workload-constants";
import { extractClientIp, hashIp } from "@/lib/security/ip";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { readBoundedJson } from "@/lib/security/request-size";

const UsageSyncRequestSchema = z.object({
  provider: z.enum(PROVIDER_VALUES),
  apiKey: z.string().trim().min(12).max(300),
  days: z.coerce.number().int().min(1).max(90).default(30),
});

export async function POST(request: NextRequest) {
  const ipHash = hashIp(extractClientIp(request));

  try {
    checkRateLimit(ipHash, {
      keyPrefix: "provider_usage_sync",
      limit: 12,
      windowMs: 60 * 60 * 1000,
    });

    const body = await readBoundedJson(request, 16 * 1024);
    const parsed = UsageSyncRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid provider sync request.",
      );
    }

    const result = await syncProviderUsageReadOnly(parsed.data);
    const status = result.ok
      ? 200
      : result.reason === "UNAUTHORIZED"
        ? 401
        : result.reason === "UNSUPPORTED_USAGE_API"
          ? 422
          : result.reason === "NO_USAGE_DATA"
            ? 200
            : 502;

    return NextResponse.json(result, { status });
  } catch (error) {
    return errorToResponse(error);
  }
}
