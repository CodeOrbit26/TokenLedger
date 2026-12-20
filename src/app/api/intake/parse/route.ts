import { NextRequest, NextResponse } from "next/server";
import { getServerEnv } from "@/config/env";
import { parsePlainEnglishWorkload } from "@/lib/ai/intake-parser";
import { recordAiIntakeEvent } from "@/lib/db/report-repository";
import {
  errorToResponse,
  ForbiddenError,
  ValidationError,
} from "@/lib/errors";
import { logEvent } from "@/lib/logger";
import { PlainEnglishIntakeRequestSchema } from "@/lib/schemas/workload";
import { extractClientIp, hashIp } from "@/lib/security/ip";
import { checkRateLimitAsync } from "@/lib/security/rate-limit";
import { readBoundedJson } from "@/lib/security/request-size";

// Allow enough headroom for Gemini request + one transient retry + DB checks.
export const maxDuration = 30;

const INTAKE_RATE_LIMIT = {
  keyPrefix: "intake_parse",
  limit: 10,
  windowMs: 60 * 60 * 1000,
};

function assertNoQueryApiKey(request: NextRequest): void {
  const params = request.nextUrl.searchParams;
  if (
    params.has("key") ||
    params.has("apiKey") ||
    params.has("api_key") ||
    params.has("gemini_api_key")
  ) {
    throw new ValidationError(
      "API keys must never be sent in URL query parameters. Use the x-gemini-api-key header.",
    );
  }
}

function assertSameOriginIfBrowser(request: NextRequest): void {
  const fetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (fetchSite === "cross-site") {
    throw new ForbiddenError(
      "Cross-site requests to the AI intake endpoint are not allowed.",
    );
  }

  const originHeader = request.headers.get("origin")?.trim();
  if (!originHeader) {
    return;
  }

  let originHost: string;
  try {
    originHost = new URL(originHeader).host.toLowerCase();
  } catch {
    throw new ForbiddenError("Invalid request Origin header.");
  }

  const allowedHosts = new Set<string>();
  const hostHeader =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (hostHeader) {
    allowedHosts.add(hostHeader.split(",")[0]!.trim().toLowerCase());
  }
  try {
    allowedHosts.add(new URL(getServerEnv().NEXT_PUBLIC_APP_URL).host.toLowerCase());
  } catch {
    // Ignore malformed fallback app URL.
  }

  if (allowedHosts.size > 0 && !allowedHosts.has(originHost)) {
    throw new ForbiddenError(
      "Origin does not match this TokenLedger host.",
    );
  }
}

async function safeRecordAiIntakeEvent(
  params: Parameters<typeof recordAiIntakeEvent>[0],
): Promise<void> {
  try {
    await recordAiIntakeEvent(params);
  } catch (error) {
    logEvent("warn", "ai_intake_event_log_failed", {
      eventType: params.eventType,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

export async function POST(request: NextRequest) {
  const ipHash = hashIp(extractClientIp(request));

  try {
    assertNoQueryApiKey(request);
    assertSameOriginIfBrowser(request);

    // Per-IP abuse protection applies equally to shared-key and personal-key calls.
    await checkRateLimitAsync(ipHash, INTAKE_RATE_LIMIT);

    // Read personal key strictly into request-scoped memory; never log, cache, or persist.
    const personalApiKey = request.headers.get("x-gemini-api-key")?.trim() || undefined;
    const keySource = personalApiKey ? "personal" : "shared";

    const body = await readBoundedJson(request);
    const parsed = PlainEnglishIntakeRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid description.",
        parsed.error.flatten(),
      );
    }

    const result = await parsePlainEnglishWorkload(parsed.data.description, {
      personalApiKey,
    });

    if (result.ok) {
      await safeRecordAiIntakeEvent({
        eventType: "ai_intake_parse",
        ipHash,
        // Personal-key usage never counts toward the shared $5/day budget.
        estimatedCostUsd: result.usedPersonalKey ? 0 : result.estimatedCostUsd,
        metadata: {
          lineCount: result.data.lines.length,
          attempts: result.attempts,
          keySource,
        },
      });

      return NextResponse.json(
        {
          fallback: false,
          usedPersonalKey: result.usedPersonalKey,
          lines: result.data.lines,
          notes: result.data.notes,
          attempts: result.attempts,
        },
        {
          headers: {
            "Cache-Control": "no-store",
          },
        },
      );
    }

    await safeRecordAiIntakeEvent({
      eventType: "ai_intake_fallback",
      ipHash,
      estimatedCostUsd: 0,
      metadata: {
        reason: result.fallbackReason,
        attempts: result.attempts,
        keySource,
      },
    });

    return NextResponse.json(
      {
        fallback: true,
        fallbackReason: result.fallbackReason,
        usedPersonalKey: result.usedPersonalKey,
        message: result.message,
        attempts: result.attempts,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    return errorToResponse(error);
  }
}
