export type LogLevel = "debug" | "info" | "warn" | "error";

const REDACTED_KEYS = new Set([
  "apiKey",
  "api_key",
  "authorization",
  "token",
  "secret",
  "serviceRoleKey",
  "service_role_key",
  "password",
  "email",
]);

function maskEmail(email: string): string {
  const [localPart, domain] = email.split("@");
  if (!localPart || !domain) return "[redacted-email]";
  const prefix = localPart.slice(0, 2);
  return `${prefix}***@${domain}`;
}

function sanitizeMeta(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(sanitizeMeta);
  if (typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEYS.has(key)) {
        if (key === "email" && typeof val === "string") {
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
