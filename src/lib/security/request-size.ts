import type { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";

export const DEFAULT_MAX_BODY_BYTES = 64 * 1024; // 64 KB

export function assertContentLengthWithinLimit(
  request: NextRequest,
  maxBytes: number = DEFAULT_MAX_BODY_BYTES,
): void {
  const header = request.headers.get("content-length");
  if (!header) return;
  const parsed = Number(header);
  if (Number.isFinite(parsed) && parsed > maxBytes) {
    throw new AppError(
      `Request body exceeds maximum allowed size of ${Math.round(maxBytes / 1024)} KB.`,
      { statusCode: 413, code: "PAYLOAD_TOO_LARGE" },
    );
  }
}

export async function readBoundedJson(
  request: NextRequest,
  maxBytes: number = DEFAULT_MAX_BODY_BYTES,
): Promise<unknown> {
  assertContentLengthWithinLimit(request, maxBytes);
  const text = await request.text();
  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    throw new AppError(
      `Request body exceeds maximum allowed size of ${Math.round(maxBytes / 1024)} KB.`,
      { statusCode: 413, code: "PAYLOAD_TOO_LARGE" },
    );
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}
