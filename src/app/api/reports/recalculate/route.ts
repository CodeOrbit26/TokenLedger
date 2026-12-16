import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorToResponse, ValidationError } from "@/lib/errors";
import { extractClientIp, hashIp } from "@/lib/security/ip";
import { checkRateLimit } from "@/lib/security/rate-limit";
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
    checkRateLimit(ipHash, RECALCULATE_RATE_LIMIT);
    const body = await readBoundedJson(request);
    const parsed = RecalculateRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Invalid report identifier for recalculation.");
    }

    const report = await recalculateReportFromExisting(
      parsed.data.reportPublicId,
      ipHash,
    );

    return NextResponse.json({ report }, { status: 201 });
  } catch (error) {
    return errorToResponse(error);
  }
}
