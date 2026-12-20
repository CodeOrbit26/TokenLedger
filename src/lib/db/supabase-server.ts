import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/config/env";
import { ExternalServiceError } from "@/lib/errors";
import { logEvent } from "@/lib/logger";

export type SupabaseUrlIssue =
  | "missing"
  | "wrapped_in_quotes"
  | "postgres_uri"
  | "missing_http_scheme"
  | "malformed_url";

export type SupabaseConfigState =
  | "configured"
  | "unconfigured"
  | "partial"
  | "invalid_url"
  | "init_error";

export interface SupabaseConfigDiagnostics {
  readonly state: SupabaseConfigState;
  readonly urlPresent: boolean;
  readonly serviceRoleKeyPresent: boolean;
  readonly urlValid: boolean;
  readonly urlIssue: SupabaseUrlIssue | null;
  readonly safeMessage: string | null;
}

export interface SupabaseClientResult {
  readonly client: SupabaseClient | null;
  readonly diagnostics: SupabaseConfigDiagnostics;
}

let cachedClient: SupabaseClient | null = null;
let cachedDiagnostics: SupabaseConfigDiagnostics | null = null;
let cachedSignature: string | null = null;

/**
 * Validates SUPABASE_URL syntax without ever echoing the raw value.
 */
export function diagnoseSupabaseUrl(rawUrl: string): SupabaseUrlIssue | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return "missing";
  }
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return "wrapped_in_quotes";
  }
  if (/^postgres(ql)?:\/\//i.test(trimmed)) {
    return "postgres_uri";
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    return "missing_http_scheme";
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "missing_http_scheme";
    }
    return null;
  } catch {
    return "malformed_url";
  }
}

function messageForUrlIssue(issue: SupabaseUrlIssue): string {
  switch (issue) {
    case "missing":
      return "SUPABASE_URL is not set.";
    case "wrapped_in_quotes":
      return "SUPABASE_URL is wrapped in literal quotes. Remove surrounding quotes in environment settings.";
    case "postgres_uri":
      return "SUPABASE_URL appears to be a PostgreSQL connection string instead of an https:// Supabase project API URL.";
    case "missing_http_scheme":
      return "SUPABASE_URL must start with https:// (or http:// for local development).";
    case "malformed_url":
      return "SUPABASE_URL is not a valid URL.";
  }
}

function buildPartialDiagnostics(
  urlPresent: boolean,
  serviceRoleKeyPresent: boolean,
  urlIssue: SupabaseUrlIssue | null,
): SupabaseConfigDiagnostics {
  if (!urlPresent && !serviceRoleKeyPresent) {
    return {
      state: "unconfigured",
      urlPresent: false,
      serviceRoleKeyPresent: false,
      urlValid: false,
      urlIssue: "missing",
      safeMessage: null,
    };
  }
  if (!urlPresent) {
    return {
      state: "partial",
      urlPresent: false,
      serviceRoleKeyPresent: true,
      urlValid: false,
      urlIssue: "missing",
      safeMessage:
        "SUPABASE_SERVICE_ROLE_KEY is set, but SUPABASE_URL is missing.",
    };
  }
  return {
    state: "partial",
    urlPresent: true,
    serviceRoleKeyPresent: false,
    urlValid: urlIssue === null,
    urlIssue,
    safeMessage:
      "SUPABASE_URL is set, but SUPABASE_SERVICE_ROLE_KEY is missing.",
  };
}

/**
 * Safely initializes or retrieves the singleton server-side Supabase client
 * alongside secret-free diagnostics. Never throws for malformed config.
 */
export function getSupabaseServerClientResult(): SupabaseClientResult {
  if (typeof window !== "undefined") {
    throw new Error("getSupabaseServerClient() must never run in the browser.");
  }

  const env = getServerEnv();
  const signature = `${env.SUPABASE_URL}\0${env.SUPABASE_SERVICE_ROLE_KEY}`;
  if (cachedDiagnostics && cachedSignature === signature) {
    return { client: cachedClient, diagnostics: cachedDiagnostics };
  }

  cachedClient = null;
  cachedSignature = signature;

  const urlPresent = Boolean(env.SUPABASE_URL);
  const serviceRoleKeyPresent = Boolean(env.SUPABASE_SERVICE_ROLE_KEY);
  const urlIssue = diagnoseSupabaseUrl(env.SUPABASE_URL);

  if (!urlPresent || !serviceRoleKeyPresent) {
    cachedDiagnostics = buildPartialDiagnostics(
      urlPresent,
      serviceRoleKeyPresent,
      urlIssue,
    );
    if (cachedDiagnostics.state === "partial") {
      logEvent("error", "supabase_config_partial", {
        urlPresent,
        serviceRoleKeyPresent,
        urlIssue,
      });
    }
    return { client: null, diagnostics: cachedDiagnostics };
  }

  if (urlIssue !== null) {
    const safeMessage = messageForUrlIssue(urlIssue);
    cachedDiagnostics = {
      state: "invalid_url",
      urlPresent: true,
      serviceRoleKeyPresent: true,
      urlValid: false,
      urlIssue,
      safeMessage,
    };
    logEvent("error", "supabase_client_init_failed", {
      state: "invalid_url",
      urlIssue,
    });
    return { client: null, diagnostics: cachedDiagnostics };
  }

  try {
    cachedClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
    cachedDiagnostics = {
      state: "configured",
      urlPresent: true,
      serviceRoleKeyPresent: true,
      urlValid: true,
      urlIssue: null,
      safeMessage: null,
    };
  } catch (error) {
    cachedClient = null;
    cachedDiagnostics = {
      state: "init_error",
      urlPresent: true,
      serviceRoleKeyPresent: true,
      urlValid: true,
      urlIssue: null,
      safeMessage:
        "Supabase client initialization failed. Check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in server environment variables.",
    };
    logEvent("error", "supabase_client_init_failed", {
      state: "init_error",
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
  }

  return { client: cachedClient, diagnostics: cachedDiagnostics };
}

/**
 * Returns a strictly server-side Supabase client initialized with the service_role key.
 * Returns null only when Supabase is genuinely unconfigured (local dev fallback).
 * Throws ExternalServiceError (502) if credentials are partially set, malformed, or fail initialization.
 */
export function getSupabaseServerClient(): SupabaseClient | null {
  const { client, diagnostics } = getSupabaseServerClientResult();
  if (diagnostics.state === "unconfigured") {
    return null;
  }
  if (!client) {
    throw new ExternalServiceError(
      "Database service is temporarily unavailable due to a server configuration error.",
      {
        reason: diagnostics.state,
        ...(diagnostics.urlIssue ? { issue: diagnostics.urlIssue } : {}),
      },
    );
  }
  return client;
}

export function resetSupabaseServerClientCache(): void {
  cachedClient = null;
  cachedDiagnostics = null;
  cachedSignature = null;
}
