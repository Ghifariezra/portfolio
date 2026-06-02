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
	const rawOrigins = c.var.env.ALLOWED_ORIGINS;

	const originsString = Array.isArray(rawOrigins)
		? rawOrigins.join(",")
		: rawOrigins;
	const origins = originsString.split(",").map((o: string) => o.trim());

	const handler = cors({
		// Gunakan fungsi untuk menentukan origin secara dinamis
		origin: (origin) => {
			// Jika origin request ada di daftar yang diizinkan, kembalikan origin tersebut
			if (origins.includes(origin)) {
				return origin;
			}
			// Jika tidak, kembalikan origin pertama dari daftar (fallback)
			return origins[0];
		},
		allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
		allowHeaders: ["Content-Type", "Authorization", "x-request-id"],
		exposeHeaders: ["x-request-id"],
		maxAge: 86400,
		credentials: true,
	});

	return handler(c, next);
};
