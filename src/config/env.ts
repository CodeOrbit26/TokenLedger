import { z } from "zod";

const serverEnvSchema = z.object({
  GEMINI_API_KEY: z.string().trim().optional().default(""),
  GEMINI_INTAKE_MODEL: z.string().trim().min(1).default("gemini-2.5-flash"),
  AI_DAILY_BUDGET_USD: z.coerce.number().min(0.5).max(5).default(5.0),
  SUPABASE_URL: z.string().trim().optional().default(""),
  SUPABASE_ANON_KEY: z.string().trim().optional().default(""),
  SUPABASE_SERVICE_ROLE_KEY: z.string().trim().optional().default(""),
  ENCRYPTION_SECRET: z.string().trim().optional().default(""),
  CRON_SECRET: z.string().trim().optional().default(""),
  RESEND_API_KEY: z.string().trim().optional().default(""),
  RESEND_FROM_EMAIL: z
    .string()
    .trim()
    .default("TokenLedger by Meterline <reports@example.com>"),
  NEXT_PUBLIC_APP_URL: z
    .string()
    .trim()
    .url()
    .catch("http://localhost:3000"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedServerEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() must only be called on the server.");
  }
  if (!cachedServerEnv) {
    cachedServerEnv = serverEnvSchema.parse({
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
      GEMINI_INTAKE_MODEL: process.env.GEMINI_INTAKE_MODEL || "gemini-2.5-flash",
      AI_DAILY_BUDGET_USD: process.env.AI_DAILY_BUDGET_USD || "5.00",
      SUPABASE_URL:
        process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL,
      SUPABASE_ANON_KEY:
        process.env.SUPABASE_ANON_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
      ENCRYPTION_SECRET: process.env.ENCRYPTION_SECRET,
      CRON_SECRET: process.env.CRON_SECRET,
      RESEND_API_KEY: process.env.RESEND_API_KEY,
      RESEND_FROM_EMAIL:
        process.env.RESEND_FROM_EMAIL ||
        "TokenLedger by Meterline <reports@example.com>",
      NEXT_PUBLIC_APP_URL:
        process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
    });
  }
  return cachedServerEnv;
}

export function resetServerEnvCache(): void {
  cachedServerEnv = null;
}

export function getIntegrationStatus() {
  const env = getServerEnv();
  return {
    geminiConfigured: Boolean(env.GEMINI_API_KEY),
    supabaseConfigured: Boolean(
      env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY,
    ),
    supabaseAuthConfigured: Boolean(
      env.SUPABASE_URL && env.SUPABASE_ANON_KEY,
    ),
    encryptionConfigured: Boolean(
      env.ENCRYPTION_SECRET && env.ENCRYPTION_SECRET.length >= 16,
    ),
    resendConfigured: Boolean(env.RESEND_API_KEY),
    cronSecretConfigured: Boolean(env.CRON_SECRET),
    dailyBudgetUsd: env.AI_DAILY_BUDGET_USD,
  };
}
