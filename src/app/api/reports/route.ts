import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { errorToResponse } from "@/lib/errors";
import { generateOwnerEditToken, sha256Hex } from "@/lib/security/crypto";
import { extractClientIp, hashIp } from "@/lib/security/ip";
import { checkRateLimitAsync } from "@/lib/security/rate-limit";
import { readBoundedJson } from "@/lib/security/request-size";
import { submitWorkloadAndCreateReport } from "@/server/report-service";

const REPORT_CREATE_RATE_LIMIT = {
  keyPrefix: "report_create",
  limit: 30,
  windowMs: 60 * 60 * 1000,
};

export async function POST(request: NextRequest) {
  const startedAt = performance.now();
  const ipHash = hashIp(extractClientIp(request));

  try {
    const [, user] = await Promise.all([
      checkRateLimitAsync(ipHash, REPORT_CREATE_RATE_LIMIT),
      getAuthenticatedUser(request),
    ]);
    const body = await readBoundedJson(request);
    const shareEditToken = generateOwnerEditToken();
    const isPublic =
      typeof (body as { isPublic?: unknown })?.isPublic === "boolean"
        ? (body as { isPublic: boolean }).isPublic
        : true;
    const expiresInHours =
      typeof (body as { expiresInHours?: unknown })?.expiresInHours === "number"
        ? (body as { expiresInHours: number }).expiresInHours
        : null;

    const report = await submitWorkloadAndCreateReport(body, ipHash, {
      ownerUserId: user?.userId ?? null,
      ownerTokenHash: sha256Hex(shareEditToken),
      isPublic,
      expiresInHours,
    });

    const elapsedMs = Math.round((performance.now() - startedAt) * 100) / 100;
    return NextResponse.json(
      { report, shareEditToken },
      {
        status: 201,
        headers: {
          "X-Response-Time-Ms": String(elapsedMs),
        },
      },
    );
  } catch (error) {
    return errorToResponse(error);
  }
}
