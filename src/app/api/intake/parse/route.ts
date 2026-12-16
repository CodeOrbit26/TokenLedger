import { NextRequest, NextResponse } from "next/server";
import { parsePlainEnglishWorkload } from "@/lib/ai/intake-parser";
import { recordAiIntakeEvent } from "@/lib/db/report-repository";
import { errorToResponse, ValidationError } from "@/lib/errors";
import { PlainEnglishIntakeRequestSchema } from "@/lib/schemas/workload";
import { extractClientIp, hashIp } from "@/lib/security/ip";
import { checkRateLimit } from "@/lib/security/rate-limit";

const INTAKE_RATE_LIMIT = {
  keyPrefix: "intake_parse",
  limit: 10,
  windowMs: 60 * 60 * 1000,
};

export async function POST(request: NextRequest) {
  const ipHash = hashIp(extractClientIp(request));

  try {
    checkRateLimit(ipHash, INTAKE_RATE_LIMIT);

    const body: unknown = await request.json().catch(() => null);
    const parsed = PlainEnglishIntakeRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid description.",
        parsed.error.flatten(),
      );
    }

    const result = await parsePlainEnglishWorkload(parsed.data.description);
    if (result.ok) {
      await recordAiIntakeEvent({
        eventType: "ai_intake_parse",
        ipHash,
        estimatedCostUsd: result.estimatedCostUsd,
        metadata: { lineCount: result.data.lines.length },
      });

      return NextResponse.json({
        fallback: false,
        lines: result.data.lines,
        notes: result.data.notes,
      });
    }

    await recordAiIntakeEvent({
      eventType: "ai_intake_fallback",
      ipHash,
      estimatedCostUsd: 0,
      metadata: { reason: result.fallbackReason },
    });

    return NextResponse.json({
      fallback: true,
      fallbackReason: result.fallbackReason,
      message: result.message,
    });
  } catch (error) {
    return errorToResponse(error);
  }
}
