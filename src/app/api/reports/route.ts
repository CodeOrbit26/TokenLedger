import { NextRequest, NextResponse } from "next/server";
import { errorToResponse } from "@/lib/errors";
import { extractClientIp, hashIp } from "@/lib/security/ip";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { readBoundedJson } from "@/lib/security/request-size";
import { submitWorkloadAndCreateReport } from "@/server/report-service";

const REPORT_CREATE_RATE_LIMIT = {
  keyPrefix: "report_create",
  limit: 30,
  windowMs: 60 * 60 * 1000,
};

export async function POST(request: NextRequest) {
  const ipHash = hashIp(extractClientIp(request));

  try {
    checkRateLimit(ipHash, REPORT_CREATE_RATE_LIMIT);
    const body = await readBoundedJson(request);
    const report = await submitWorkloadAndCreateReport(body, ipHash);

    return NextResponse.json({ report }, { status: 201 });
  } catch (error) {
    return errorToResponse(error);
  }
}
