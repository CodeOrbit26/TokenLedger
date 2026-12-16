import { NextRequest, NextResponse } from "next/server";
import { errorToResponse } from "@/lib/errors";
import { fetchPublicReport } from "@/server/report-service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const report = await fetchPublicReport(id);
    return NextResponse.json({ report });
  } catch (error) {
    return errorToResponse(error);
  }
}
