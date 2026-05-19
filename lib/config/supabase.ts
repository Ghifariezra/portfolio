import type { Env } from "@lib/config/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type { SupabaseClient };

/**
 * Creates a Supabase service role client (bypasses RLS).
 * This is the only client needed for a portfolio API —
 * auth is handled at the Hono middleware layer via JWT,
 * not at the Supabase layer.
 */
export function createSupabaseClient(env: Env): SupabaseClient {
	return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
		auth: {
			persistSession: false,
			autoRefreshToken: false,
			detectSessionInUrl: false,
		},
		global: {
			headers: { "x-client": "portfolio-api" },
		},
	});
}
