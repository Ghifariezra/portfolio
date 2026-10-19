import type { AppContext } from "@lib/core/context";
import { cors } from "hono/cors";
import { createMiddleware } from "hono/factory";

const METHODS = ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"];
const HEADERS = ["Authorization", "Content-Type"];
const PREFLIGHT_MAX_AGE_SECONDS = 600;

/**
 * "a, b/" -> ["a", "b"]. Origin tidak pernah diakhiri "/", dan "*" dibuang:
 * daftar ini hanya berisi origin yang disebut eksplisit, tidak pernah memantulkan origin sembarang.
 */
export function parseOrigins(raw: string | undefined): string[] {
    return (raw ?? "")
        .split(",")
        .map((o) => o.trim().replace(/\/+$/, ""))
        .filter((o) => o !== "" && o !== "*");
}

/** Env di Workers bisa berbeda tiap request, jadi daftar origin dibaca per request. */
export const corsMiddleware = createMiddleware<AppContext>(async (c, next) => {
    const allowed = parseOrigins(c.env?.ALLOWED_ORIGINS);

    return cors({
        origin: (origin) => (allowed.includes(origin) ? origin : null),
        allowMethods: METHODS,
        allowHeaders: HEADERS,
        maxAge: PREFLIGHT_MAX_AGE_SECONDS,
    })(c, next);
});
