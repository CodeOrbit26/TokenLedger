import { NextResponse } from "next/server";
import { logEvent } from "@/lib/logger";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    message: string,
    options: { statusCode: number; code: string; details?: unknown },
  ) {
    super(message);
    this.name = new.target.name;
    this.statusCode = options.statusCode;
    this.code = options.code;
    this.details = options.details;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, { statusCode: 400, code: "VALIDATION_ERROR", details });
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, { statusCode: 404, code: "NOT_FOUND" });
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = "Authentication required.") {
    super(message, { statusCode: 401, code: "UNAUTHORIZED" });
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = "You do not have permission to perform this action.") {
    super(message, { statusCode: 403, code: "FORBIDDEN" });
  }
}

export class GoneError extends AppError {
  constructor(message: string = "This resource has expired or been revoked.") {
    super(message, { statusCode: 410, code: "GONE" });
  }
}

export class RateLimitError extends AppError {
  public readonly retryAfterSeconds: number;

  constructor(message: string, retryAfterSeconds: number) {
    super(message, {
      statusCode: 429,
      code: "RATE_LIMIT_EXCEEDED",
      details: { retryAfterSeconds },
    });
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class BudgetExceededError extends AppError {
  constructor(message: string) {
    super(message, { statusCode: 503, code: "AI_BUDGET_EXCEEDED" });
  }
}

export class ExternalServiceError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, {
      statusCode: 502,
      code: "EXTERNAL_SERVICE_ERROR",
      details,
    });
  }
}

export function errorToResponse(error: unknown, requestId?: string): NextResponse {
  if (error instanceof RateLimitError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
          requestId,
        },
      },
      {
        status: error.statusCode,
        headers: {
          "Retry-After": String(error.retryAfterSeconds),
        },
      },
    );
  }

  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
          requestId,
        },
      },
      { status: error.statusCode },
    );
  }

  logEvent("error", "unhandled_api_error", {
    requestId,
    message: error instanceof Error ? error.message : String(error),
  });

  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred.",
        requestId,
      },
    },
    { status: 500 },
  );
}
