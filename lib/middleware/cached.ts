import type { AppContext } from "@lib/core/context";
import type { Context } from "hono";
import { cache } from "hono/cache";

// ─── Cache Name ───────────────────────────────────────────────────────────────

const CACHE_NAME = "portfolio-api-v1";

// ─── TTL Presets (in seconds) ─────────────────────────────────────────────────

const TTL = {
	/** Profile, certificates, skills — near-static */
	STATIC: { sMaxAge: 86400, maxAge: 3600, swr: 3600 },
	/** Blog/project detail pages */
	DETAIL: { sMaxAge: 3600, maxAge: 300, swr: 600 },
	/** Blog/project list pages */
	LIST: { sMaxAge: 300, maxAge: 60, swr: 120 },
	/** Short-lived / frequently updated */
	SHORT: { sMaxAge: 60, maxAge: 30, swr: 30 },
} as const;

type TTLKey = keyof typeof TTL;

// ─── Cache-Control Builder ────────────────────────────────────────────────────

function cc(key: TTLKey): string {
	const t = TTL[key];
	return `public, s-maxage=${t.sMaxAge}, max-age=${t.maxAge}, stale-while-revalidate=${t.swr}`;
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
