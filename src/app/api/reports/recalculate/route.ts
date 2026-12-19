import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorToResponse, ValidationError } from "@/lib/errors";
import { extractClientIp, hashIp } from "@/lib/security/ip";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { generateOwnerEditToken, sha256Hex } from "@/lib/security/crypto";
import { checkRateLimitAsync } from "@/lib/security/rate-limit";
import { readBoundedJson } from "@/lib/security/request-size";
import { recalculateReportFromExisting } from "@/server/report-service";

const RECALCULATE_RATE_LIMIT = {
  keyPrefix: "report_recalc",
  limit: 20,
  windowMs: 60 * 60 * 1000,
};

const RecalculateRequestSchema = z.object({
  reportPublicId: z.string().trim().min(4).max(64),
});

export async function POST(request: NextRequest) {
  const ipHash = hashIp(extractClientIp(request));

  try {
    const [, user] = await Promise.all([
      checkRateLimitAsync(ipHash, RECALCULATE_RATE_LIMIT),
      getAuthenticatedUser(request),
    ]);
    const body = await readBoundedJson(request);
    const parsed = RecalculateRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Invalid report identifier for recalculation.");
    }

    const shareEditToken = generateOwnerEditToken();
    const report = await recalculateReportFromExisting(
      parsed.data.reportPublicId,
      ipHash,
      {
        ownerUserId: user?.userId ?? null,
        ownerTokenHash: sha256Hex(shareEditToken),
        isPublic: true,
      },
    );

    return NextResponse.json({ report, shareEditToken }, { status: 201 });
  } catch (error) {
    return errorToResponse(error);
  }
}
