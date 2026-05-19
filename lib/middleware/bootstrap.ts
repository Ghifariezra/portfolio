import { validateEnv } from "@lib/config/env";
import { createSupabaseClient } from "@lib/config/supabase";
import type { AppContext } from "@lib/core/context";
import type { MiddlewareHandler } from "hono";

/**
 * Must be the **first** middleware registered on the app.
 * - Validates env bindings
 * - Creates per-request Supabase client
 * - Generates request ID for tracing
 */
export const bootstrap: MiddlewareHandler<AppContext> = async (c, next) => {
	const env = validateEnv(c.env);

	const requestId =
		c.req.header("cf-ray") ??
		c.req.header("x-request-id") ??
		crypto.randomUUID();

	c.set("env", env);
	c.set("db", createSupabaseClient(env));
	c.set("requestId", requestId);
	c.set("userId", null);

	await next();
};
