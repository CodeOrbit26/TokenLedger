import { NextRequest, NextResponse } from "next/server";
import { errorToResponse } from "@/lib/errors";
import { extractClientIp, hashIp } from "@/lib/security/ip";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { readBoundedJson } from "@/lib/security/request-size";
import { captureLeadAndSendReport } from "@/server/lead-service";

const LEAD_RATE_LIMIT = {
  keyPrefix: "lead_capture",
  limit: 5,
  windowMs: 60 * 60 * 1000,
};

export async function POST(request: NextRequest) {
  const ipHash = hashIp(extractClientIp(request));

  try {
    checkRateLimit(ipHash, LEAD_RATE_LIMIT);
    const body = await readBoundedJson(request);
    const result = await captureLeadAndSendReport(body, ipHash);

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorToResponse(error);
  }
}
