import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/config/env";

let cachedClient: SupabaseClient | null = null;

/**
 * Returns a strictly server-side Supabase client initialized with the service_role key.
 * Returns null if Supabase credentials are not configured in the environment.
 */
export function getSupabaseServerClient(): SupabaseClient | null {
  if (typeof window !== "undefined") {
    throw new Error("getSupabaseServerClient() must never run in the browser.");
  }

  const env = getServerEnv();
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }

  if (!cachedClient) {
    cachedClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }

  return cachedClient;
}
