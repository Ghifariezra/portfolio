import type { AppContext } from "@lib/core/context";
import type { Context, MiddlewareHandler } from "hono";
import { cache } from "hono/cache";

export const noStore = (): MiddlewareHandler<AppContext> => async (c, next) => {
	await next();
	c.header("Cache-Control", "no-store");
};

// ─── Cache Name ───────────────────────────────────────────────────────────────

const CACHE_NAME = "portfolio-api-v1";

// ─── TTL Presets (in seconds) ─────────────────────────────────────────────────

const TTL = {
	STATIC: { sMaxAge: 3600 },
	DETAIL: { sMaxAge: 120 },
	LIST: { sMaxAge: 300 },
	SHORT: { sMaxAge: 60 },
} as const;

type TTLKey = keyof typeof TTL;

// ─── Cache-Control Builder ────────────────────────────────────────────────────

function cc(key: TTLKey): string {
	return `public, max-age=0, must-revalidate, s-maxage=${TTL[key].sMaxAge}`;
}

// ─── Cache Key Generator ──────────────────────────────────────────────────────
//
// Default key is c.req.url which already includes query params (?page=1&limit=20).
// Normalise by sorting query params so ?limit=20&page=1 and ?page=1&limit=20
// resolve to the same cache entry.

function originTag(c: Context<AppContext>): string {
	const origin = c.req.header("Origin") ?? "";
	const allowed = c.get("env").ALLOWED_ORIGINS;
	return allowed.includes(origin) ? origin : "";
}

function normalizedUrl(c: Context<AppContext>): string {
	const url = new URL(c.req.url);
	url.searchParams.sort();
	url.searchParams.set("__o", originTag(c));
	return url.toString();
}

function pathOnly(c: Context<AppContext>): string {
	const url = new URL(c.req.url);
	url.search = "";
	url.searchParams.set("__o", originTag(c));
	return url.toString();
}

// ─── Middleware Factories ─────────────────────────────────────────────────────

/**
 * Cache middleware for **list** endpoints (blogs, projects).
 * TTL: s-maxage=300, swr=120
 *
 * @example
 * publicRoutes.get("/blogs", cachedList(), publicController.getBlogs)
 */
export function cachedList() {
	return cache({
		cacheName: CACHE_NAME,
		cacheControl: cc("LIST"),
		keyGenerator: normalizedUrl,
		onCacheNotAvailable: false, // silence the log in wrangler dev
	});
}

/**
 * Cache middleware for **detail** endpoints (blog/:slug, project/:slug).
 * TTL: s-maxage=3600, swr=600
 *
 * @example
 * publicRoutes.get("/blogs/:slug", cachedDetail(), publicController.getBlogBySlug)
 */
export function cachedDetail() {
	return cache({
		cacheName: CACHE_NAME,
		cacheControl: cc("DETAIL"),
		keyGenerator: normalizedUrl,
		onCacheNotAvailable: false,
	});
}

/**
 * Same TTL as cachedDetail, but ignores the query string entirely.
 * Use for endpoints that take no params (e.g. github/contributions),
 * so ?x=random can't bypass the cache and hammer upstream.
 */
export function cachedDetailNoQuery() {
	return cache({
		cacheName: CACHE_NAME,
		cacheControl: cc("DETAIL"),
		keyGenerator: pathOnly,
		onCacheNotAvailable: false,
	});
}

/**
 * Cache middleware for **static** endpoints (profile, certificates, skills).
 * TTL: s-maxage=86400, swr=3600
 *
 * @example
 * publicRoutes.get("/profile", cachedStatic(), publicController.getProfile)
 */
export function cachedStatic() {
	return cache({
		cacheName: CACHE_NAME,
		cacheControl: cc("STATIC"),
		keyGenerator: normalizedUrl,
		onCacheNotAvailable: false,
	});
}

/**
 * Cache middleware for **short-lived** endpoints.
 * TTL: s-maxage=60, swr=30
 */
export function cachedShort() {
	return cache({
		cacheName: CACHE_NAME,
		cacheControl: cc("SHORT"),
		keyGenerator: normalizedUrl,
		onCacheNotAvailable: false,
	});
}

const PUBLIC_PREFIX = "/api/v1/public";
const PURGE_PATHS = ["/home", "/projects", "/notes", "/apps"].map(
	(p) => PUBLIC_PREFIX + p,
);

export async function purgePublicCache(c: Context<AppContext>) {
	const store = await caches.open(CACHE_NAME);
	const base = new URL(c.req.url).origin;
	const allowed = c.get("env").ALLOWED_ORIGINS;
	const origins = ["", ...(Array.isArray(allowed) ? allowed : [allowed])];

	await Promise.all(
		PURGE_PATHS.flatMap((path) =>
			origins.map((o) => {
				const u = new URL(path, base);
				u.searchParams.set("__o", o); // harus identik dengan key di normalizedUrl
				return store.delete(u.toString());
			}),
		),
	);
}

export const purgeOnWrite =
	(): MiddlewareHandler<AppContext> => async (c, next) => {
		await next();
		if (!["POST", "PUT", "PATCH", "DELETE"].includes(c.req.method)) return;
		if (c.res.status >= 400) return;
		try {
			await purgePublicCache(c);
		} catch (e) {
			console.error("[purge]", e); // jangan sampai mutation gagal gara-gara purge
		}
	};
