import type { IntakeFallbackReason } from "@/lib/ai/intake-parser";
import type { ExtractedWorkloadLine } from "@/lib/schemas/workload";

export interface IntakeApiPayload {
  fallback?: boolean;
  fallbackReason?: IntakeFallbackReason;
  usedPersonalKey?: boolean;
  message?: string;
  lines?: ExtractedWorkloadLine[];
  notes?: string;
  error?: { code?: string; message?: string };
}

export interface IntakeFailureAlert {
  variant: "warning";
  title: string;
  message: string;
  canUsePersonalKey?: boolean;
}

export type ClassifiedIntakeOutcome =
  | {
      ok: true;
      lines: ExtractedWorkloadLine[];
      notes: string;
      usedPersonalKey: boolean;
    }
  | {
      ok: false;
      alert: IntakeFailureAlert;
    };

/**
 * Classifies an HTTP response from POST /api/intake/parse without ever
 * turning server/gateway/non-JSON responses into a generic "network error".
 */
export function classifyIntakeHttpResponse(params: {
  ok: boolean;
  status: number;
  rawBody: string;
}): ClassifiedIntakeOutcome {
  const { ok, status, rawBody } = params;
  let payload: IntakeApiPayload | null = null;

  if (rawBody.trim().length > 0) {
    try {
      payload = JSON.parse(rawBody) as IntakeApiPayload;
    } catch {
      payload = null;
    }
  }

  // Non-JSON response (e.g., Vercel HTML 502/504/500 gateway error or empty body)
  if (!payload) {
    if (status === 504 || status === 408) {
      return {
        ok: false,
        alert: {
          variant: "warning",
          title: `AI extraction timed out (HTTP ${status})`,
          message:
            "The server took too long to respond. Your text is preserved — retry extraction, use your own Gemini API key, or click Continue manually.",
          canUsePersonalKey: true,
        },
      };
    }
    if (status === 429) {
      return {
        ok: false,
        alert: {
          variant: "warning",
          title: "Rate limit reached (HTTP 429)",
          message:
            "Too many extraction requests right now. Your text is preserved — wait a moment or click Continue manually.",
          canUsePersonalKey: false,
        },
      };
    }
    if (!ok) {
      return {
        ok: false,
        alert: {
          variant: "warning",
          title: `Server error (HTTP ${status})`,
          message:
            "The extraction endpoint returned an unexpected response. Your text is preserved — retry or click Continue manually.",
          canUsePersonalKey: true,
        },
      };
    }
    return {
      ok: false,
      alert: {
        variant: "warning",
        title: "Unexpected extraction response",
        message:
          "The server returned an unreadable response. Your text is preserved — retry or click Continue manually.",
        canUsePersonalKey: false,
      },
    };
  }

  if (!ok) {
    const serverMessage = payload.error?.message ?? payload.message;
    const errorCode = payload.error?.code;

    if (status === 429 || errorCode === "RATE_LIMIT_EXCEEDED") {
      return {
        ok: false,
        alert: {
          variant: "warning",
          title: "Rate limit reached",
          message:
            serverMessage ??
            "Too many extraction requests. Your text is preserved — wait briefly or click Continue manually.",
          canUsePersonalKey: false,
        },
      };
    }
    if (status === 400 || errorCode === "VALIDATION_ERROR") {
      return {
        ok: false,
        alert: {
          variant: "warning",
          title: "Invalid workload description",
          message:
            serverMessage ??
            "Check your description length and try again, or click Continue manually.",
          canUsePersonalKey: false,
        },
      };
    }
    if (status === 403 || errorCode === "FORBIDDEN") {
      return {
        ok: false,
        alert: {
          variant: "warning",
          title: "Request blocked",
          message:
            serverMessage ??
            "This request was rejected for cross-site security. Reload the page or click Continue manually.",
          canUsePersonalKey: false,
        },
      };
    }
    return {
      ok: false,
      alert: {
        variant: "warning",
        title: `Server error (HTTP ${status})`,
        message:
          serverMessage ??
          "The extraction service encountered an error. Your text is preserved — retry or click Continue manually.",
        canUsePersonalKey: true,
      },
    };
  }

  if (payload.fallback || !Array.isArray(payload.lines) || payload.lines.length === 0) {
    const reason = payload.fallbackReason;
    const usedPersonal = Boolean(payload.usedPersonalKey);
    let title = "Manual workload entry ready";
    let canUsePersonalKey = false;

    if (reason === "AI_DISABLED") {
      title = "Manual workload entry ready";
      canUsePersonalKey = true;
    } else if (reason === "TIMEOUT") {
      title = "AI extraction timed out";
      canUsePersonalKey = true;
    } else if (reason === "BUDGET_EXCEEDED") {
      title = "Daily AI extraction limit reached";
      canUsePersonalKey = true;
    } else if (reason === "RATE_LIMITED") {
      title = usedPersonal
        ? "Personal Gemini key quota exceeded"
        : "Shared AI quota or rate limit reached";
      canUsePersonalKey = true;
    } else if (reason === "INVALID_KEY") {
      title = usedPersonal
        ? "Invalid personal Gemini API key"
        : "Shared Gemini API key rejected";
      canUsePersonalKey = true;
    } else if (reason === "INVALID_OUTPUT") {
      title = "Could not parse AI output";
      canUsePersonalKey = false;
    } else if (reason === "PROVIDER_ERROR") {
      title = "AI extraction service unavailable";
      canUsePersonalKey = true;
    }

    return {
      ok: false,
      alert: {
        variant: "warning",
        title,
        message:
          payload.message ??
          payload.error?.message ??
          "AI intake is currently unavailable. Click Continue manually to pick providers and enter numbers directly.",
        canUsePersonalKey,
      },
    };
  }

  return {
    ok: true,
    lines: payload.lines,
    notes: payload.notes ?? "",
    usedPersonalKey: Boolean(payload.usedPersonalKey),
  };
}

/**
 * Classifies exceptions thrown strictly by fetch() (abort/timeout vs network drop)
 * vs unexpected client-side bugs.
 */
export function classifyIntakeClientException(error: unknown): IntakeFailureAlert {
  if (
    error instanceof Error &&
    (error.name === "AbortError" || error.name === "TimeoutError")
  ) {
    return {
      variant: "warning",
      title: "AI extraction timed out",
      message:
        "The request took longer than expected. Your text is preserved — retry extraction or click Continue manually.",
      canUsePersonalKey: true,
    };
  }

  if (error instanceof TypeError) {
    return {
      variant: "warning",
      title: "Connection error — manual mode ready",
      message:
        "Could not reach the extraction endpoint (network offline or blocked). Your text is preserved — retry or continue manually.",
      canUsePersonalKey: false,
    };
  }

  return {
    variant: "warning",
    title: "Extraction error — manual mode ready",
    message:
      "An unexpected error occurred while processing the response. Your text is preserved — retry or continue manually.",
    canUsePersonalKey: false,
  };
}
