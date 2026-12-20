export type LogLevel = "debug" | "info" | "warn" | "error";

const REDACTED_KEYS = new Set([
  "apikey",
  "api_key",
  "authorization",
  "token",
  "secret",
  "servicerolekey",
  "service_role_key",
  "password",
  "email",
  "x-gemini-api-key",
  "xgeminiapikey",
  "geminiapikey",
  "gemini_api_key",
  "x-api-key",
  "api-key",
  "cookie",
  "set-cookie",
]);

function maskEmail(email: string): string {
  const [localPart, domain] = email.split("@");
  if (!localPart || !domain) return "[redacted-email]";
  const prefix = localPart.slice(0, 2);
  return `${prefix}***@${domain}`;
}

function scrubSecretStrings(value: string): string {
  return value
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[REDACTED_KEY]")
    .replace(/([?&](?:key|api_key|apiKey)=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]");
}

function sanitizeMeta(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return scrubSecretStrings(value);
  if (Array.isArray(value)) return value.map(sanitizeMeta);
  if (typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      const normalized = key.toLowerCase();
      if (REDACTED_KEYS.has(normalized)) {
        if (normalized === "email" && typeof val === "string") {
          clean[key] = maskEmail(val);
        } else {
          clean[key] = "[REDACTED]";
        }
      } else {
        clean[key] = sanitizeMeta(val);
      }
    }
    return clean;
  }
  return value;
}

export function logEvent(
  level: LogLevel,
  event: string,
  meta?: Record<string, unknown>,
): void {
  const entry = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(meta ? { meta: sanitizeMeta(meta) } : {}),
  };
  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}
