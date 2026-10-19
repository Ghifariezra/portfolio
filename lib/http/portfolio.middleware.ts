import type { AppContext } from "@lib/core/context";
import { ServiceUnavailableError } from "@lib/core/errors";
import { parsePortfolioEnv } from "@lib/env";
import { PortfolioContainer } from "@lib/modules/portfolio/portfolio.container";
import { createMiddleware } from "hono/factory";
import { ZodError } from "zod";

/** Satu container (DI) per request. Env di Workers bisa berbeda tiap request. */
export const withContainer = createMiddleware<AppContext>(async (c, next) => {
    try {
        c.set("container", new PortfolioContainer(parsePortfolioEnv(c.env)));
    } catch (err) {
        if (err instanceof ZodError) {
            console.error(
                "[env] invalid portfolio env:",
                err.issues.map((i) => i.path.join(".")),
            );
            throw new ServiceUnavailableError("Portfolio API is not configured");
        }
        throw err;
    }
    await next();
});

export const requireAdmin = createMiddleware<AppContext>(async (c, next) => {
    await c.var.container.guard.assert(c.req.raw);
    await next();
});

// Ubah angka di sini kalau data hasil edit dashboard perlu muncul lebih cepat / lebih lambat.
const PUBLIC_CACHE_CONTROL = "public, max-age=60, s-maxage=300, stale-while-revalidate=600";

/** Cache-Control ringan untuk GET publik yang sukses. */
export const publicCacheHeaders = createMiddleware<AppContext>(async (c, next) => {
    await next();
    if (c.req.method === "GET" && c.res.status === 200) {
        c.header("Cache-Control", PUBLIC_CACHE_CONTROL);
    }
});

/**
 * Respons admin (data tersembunyi, error auth) tidak boleh disimpan cache perantara mana pun.
 * Dipasang sebelum withContainer supaya error konfigurasi ikut kena.
 */
export const adminNoStore = createMiddleware<AppContext>(async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
});
