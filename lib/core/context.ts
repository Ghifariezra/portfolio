import type { Env } from "@lib/config/env";
import type { SupabaseClient } from "@supabase/supabase-js";

export type AppVariables = {
	/** Validated environment */
	env: Env;
	/** Supabase service role client */
	db: SupabaseClient;
	/** Authenticated user ID (set by auth middleware) */
	userId: string | null;
	/** Request ID for tracing */
	requestId: string;
};

export type AppBindings = Cloudflare.Env;

export type AppContext = {
	Bindings: AppBindings;
	Variables: AppVariables;
};
