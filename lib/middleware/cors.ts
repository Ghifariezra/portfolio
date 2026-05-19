import type { AppContext } from "@lib/core/context";
import type { MiddlewareHandler } from "hono";
import { cors } from "hono/cors";

/**
 * Dynamic CORS middleware — reads allowed origins from `c.var.env`.
 * Must be used **after** the `bootstrap` middleware.
 *
 * @example
 * app.use("*", bootstrap)
 * app.use("*", corsMiddleware)
 */
export const corsMiddleware: MiddlewareHandler<AppContext> = async (
	c,
	next,
) => {
	const { ALLOWED_ORIGINS } = c.var.env;

	const handler = cors({
		origin: ALLOWED_ORIGINS.includes("*") ? "*" : ALLOWED_ORIGINS,
		allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
		allowHeaders: ["Content-Type", "Authorization", "x-request-id"],
		exposeHeaders: ["x-request-id"],
		maxAge: 86400,
		credentials: !ALLOWED_ORIGINS.includes("*"),
	});

	return handler(c, next);
};
