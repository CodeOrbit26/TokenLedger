import { createClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { getServerEnv } from "@/config/env";
import {
  diagnoseSupabaseUrl,
  getSupabaseServerClientResult,
} from "@/lib/db/supabase-server";

export interface AuthenticatedUser {
  readonly userId: string;
  readonly email: string | null;
}

/**
 * Verifies a Supabase Auth access token strictly server-side via Supabase GoTrue (`getUser`).
 * Returns null if unauthenticated or if Supabase Auth is not configured / misconfigured.
 */
export async function getAuthenticatedUser(
  request: NextRequest,
): Promise<AuthenticatedUser | null> {
  const authHeader = request.headers.get("authorization");
  const bearer = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : request.cookies.get("tl_access_token")?.value?.trim();

  if (!bearer) return null;

  const env = getServerEnv();
  const { client: serviceClient } = getSupabaseServerClientResult();
  let client = serviceClient;

  if (!client && env.SUPABASE_URL && env.SUPABASE_ANON_KEY) {
    if (diagnoseSupabaseUrl(env.SUPABASE_URL) !== null) {
      return null;
    }
    try {
      client = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
    } catch {
      return null;
    }
  }

  if (!client) return null;

  try {
    const { data, error } = await client.auth.getUser(bearer);
    if (error || !data.user) return null;
    return {
      userId: data.user.id,
      email: data.user.email ?? null,
    };
  } catch {
    return null;
  }
}
