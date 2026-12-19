import { getSupabaseServerClient } from "@/lib/db/supabase-server";
import { ValidationError } from "@/lib/errors";
import {
  CURRENCY_VALUES,
  PROVIDER_VALUES,
  REGION_VALUES,
  type InferenceRegion,
  type ProviderId,
  type SupportedCurrency,
} from "@/lib/schemas/workload-constants";
import {
  decryptSecret,
  encryptSecret,
  maskSecret,
} from "@/lib/security/crypto";
import { z } from "zod";

export const UserProfileSettingsSchema = z.object({
  displayName: z.string().trim().max(80).default(""),
  preferredCurrency: z.enum(CURRENCY_VALUES).default("USD"),
  preferredRegion: z.enum(REGION_VALUES).default("global"),
});

export type UserProfileSettings = z.infer<typeof UserProfileSettingsSchema>;

export interface ProviderConnectionSummary {
  readonly providerId: ProviderId;
  readonly keyHint: string;
  readonly keyVersion: string;
  readonly lastSyncedAt: string | null;
  readonly updatedAt: string;
}

export async function getUserSettingsData(userId: string): Promise<{
  profile: UserProfileSettings;
  connections: ProviderConnectionSummary[];
  recentReports: Array<{
    publicId: string;
    currency: string;
    currentMonthlyUsd: number;
    optimizedMonthlyUsd: number;
    createdAt: string;
    isPublic: boolean;
    revokedAt: string | null;
  }>;
}> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    throw new ValidationError("Supabase is not configured in this runtime.");
  }

  const [profileRes, connectionsRes, reportsRes] = await Promise.all([
    supabase
      .from("user_profiles")
      .select("display_name, preferred_currency, preferred_region")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("provider_connections")
      .select("provider_id, key_hint, key_version, last_synced_at, updated_at")
      .eq("user_id", userId),
    supabase
      .from("reports")
      .select(
        "public_id, currency, current_monthly_usd, optimized_monthly_usd, created_at, is_public, revoked_at",
      )
      .eq("owner_user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  return {
    profile: {
      displayName: profileRes.data?.display_name ?? "",
      preferredCurrency:
        (profileRes.data?.preferred_currency as SupportedCurrency) ?? "USD",
      preferredRegion:
        (profileRes.data?.preferred_region as InferenceRegion) ?? "global",
    },
    connections: (connectionsRes.data ?? []).map((row) => ({
      providerId: row.provider_id as ProviderId,
      keyHint: row.key_hint,
      keyVersion: row.key_version,
      lastSyncedAt: row.last_synced_at,
      updatedAt: row.updated_at,
    })),
    recentReports: (reportsRes.data ?? []).map((r) => ({
      publicId: r.public_id,
      currency: r.currency,
      currentMonthlyUsd: Number(r.current_monthly_usd),
      optimizedMonthlyUsd: Number(r.optimized_monthly_usd),
      createdAt: r.created_at,
      isPublic: r.is_public ?? true,
      revokedAt: r.revoked_at ?? null,
    })),
  };
}

export async function upsertUserProfileSettings(
  userId: string,
  input: UserProfileSettings,
): Promise<UserProfileSettings> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    throw new ValidationError("Supabase is not configured in this runtime.");
  }

  const parsed = UserProfileSettingsSchema.parse(input);
  const { error } = await supabase.from("user_profiles").upsert(
    {
      user_id: userId,
      display_name: parsed.displayName,
      preferred_currency: parsed.preferredCurrency,
      preferred_region: parsed.preferredRegion,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (error) {
    throw new Error(`Failed to save user settings: ${error.message}`);
  }
  return parsed;
}

export async function saveEncryptedProviderConnection(params: {
  userId: string;
  providerId: ProviderId;
  rawApiKey: string;
}): Promise<ProviderConnectionSummary> {
  if (!PROVIDER_VALUES.includes(params.providerId)) {
    throw new ValidationError("Unsupported provider.");
  }
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    throw new ValidationError("Supabase is not configured in this runtime.");
  }

  const trimmed = params.rawApiKey.trim();
  if (trimmed.length < 12) {
    throw new ValidationError("API credential appears too short.");
  }

  const encrypted = encryptSecret(trimmed);
  const hint = maskSecret(trimmed);
  const now = new Date().toISOString();

  const { error } = await supabase.from("provider_connections").upsert(
    {
      user_id: params.userId,
      provider_id: params.providerId,
      key_hint: hint,
      encrypted_secret: encrypted,
      key_version: "v1",
      updated_at: now,
    },
    { onConflict: "user_id,provider_id" },
  );

  if (error) {
    throw new Error(`Failed to save provider connection: ${error.message}`);
  }

  return {
    providerId: params.providerId,
    keyHint: hint,
    keyVersion: "v1",
    lastSyncedAt: null,
    updatedAt: now,
  };
}

export async function getDecryptedProviderKeyForUser(
  userId: string,
  providerId: ProviderId,
): Promise<string | null> {
  const supabase = getSupabaseServerClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("provider_connections")
    .select("encrypted_secret")
    .eq("user_id", userId)
    .eq("provider_id", providerId)
    .maybeSingle();

  if (!data?.encrypted_secret) return null;
  return decryptSecret(data.encrypted_secret);
}

export async function removeProviderConnection(
  userId: string,
  providerId: ProviderId,
): Promise<void> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    throw new ValidationError("Supabase is not configured in this runtime.");
  }

  await supabase
    .from("provider_connections")
    .delete()
    .eq("user_id", userId)
    .eq("provider_id", providerId);
}

export async function deleteUserAccountAndData(userId: string): Promise<void> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    throw new ValidationError("Supabase is not configured in this runtime.");
  }

  // Delete provider secrets, user profile, owned reports, and owned workloads
  await supabase.from("provider_connections").delete().eq("user_id", userId);
  await supabase.from("user_profiles").delete().eq("user_id", userId);
  await supabase.from("reports").delete().eq("owner_user_id", userId);
  await supabase.from("workloads").delete().eq("owner_user_id", userId);

  const { error } = await supabase.auth.admin.deleteUser(userId);
  if (error) {
    throw new Error(`Failed to remove auth account: ${error.message}`);
  }
}
