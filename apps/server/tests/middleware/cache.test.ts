import { type CacheStore, cacheResponses } from "@lib/middleware/cache";
import { type Context, Hono } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { describe, expect, it, vi } from "vitest";
import { MemoryCacheStore } from "../helpers/memory-cache-store";

const TTL = { 200: 600, 404: 60 };

function build(status: ContentfulStatusCode = 200, store: CacheStore = new MemoryCacheStore()) {
    const handler = vi.fn((c: Context) => c.json({ path: c.req.path }, status));
    const app = new Hono();
    app.use("*", cacheResponses({ store, ttlByStatus: TTL }));
    app.get("/:repo", handler);
    app.post("/:repo", handler);
    return { app, store: store as MemoryCacheStore, handler };
}

const xCache = (res: Response) => res.headers.get("X-Cache");

describe("cacheResponses", () => {
    it("serves the second request from cache and runs the handler once", async () => {
        const { app, handler } = build();
        const first = await app.request("/demo");
        const second = await app.request("/demo");

        expect(xCache(first)).toBe("MISS");
        expect(xCache(second)).toBe("HIT");
        expect(await second.json()).toEqual(await first.json());
        expect(second.headers.get("content-type")).toContain("application/json");
        expect(handler).toHaveBeenCalledTimes(1);
    });

    it("keeps different paths in separate entries", async () => {
        const { app, handler } = build();
        await app.request("/a");
        await app.request("/b");
        expect(handler).toHaveBeenCalledTimes(2);
    });

    it("ignores the query string so it cannot be used to bypass the cache", async () => {
        const { app, handler } = build();
        await app.request("/demo");
        const res = await app.request("/demo?cachebust=123");

        expect(xCache(res)).toBe("HIT");
        expect(handler).toHaveBeenCalledTimes(1);
    });

    it("treats the path as case-insensitive", async () => {
        const { app, handler } = build();
        await app.request("/Demo");
        const res = await app.request("/demo");

        expect(xCache(res)).toBe("HIT");
        expect(handler).toHaveBeenCalledTimes(1);
    });

    it("expires a 200 entry exactly at its TTL (599s hit, 600s miss)", async () => {
        const { app, store, handler } = build(200);
        await app.request("/demo");

        store.advance(599);
        expect(xCache(await app.request("/demo"))).toBe("HIT");

        store.advance(1);
        expect(xCache(await app.request("/demo"))).toBe("MISS");
        expect(handler).toHaveBeenCalledTimes(2);
    });

    it("expires a 404 entry exactly at its TTL (59s hit, 60s miss)", async () => {
        const { app, store, handler } = build(404);
        await app.request("/demo");

        store.advance(59);
        expect(xCache(await app.request("/demo"))).toBe("HIT");

        store.advance(1);
        expect(xCache(await app.request("/demo"))).toBe("MISS");
        expect(handler).toHaveBeenCalledTimes(2);
    });

    it.each([400, 500, 502] as const)("never caches status %i", async (status) => {
        const { app, store, handler } = build(status);
        const first = await app.request("/demo");
        const second = await app.request("/demo");

        expect(xCache(first)).toBe("MISS");
        expect(xCache(second)).toBe("MISS");
        expect(handler).toHaveBeenCalledTimes(2);
        expect(store.size).toBe(0);
    });

    it("bypasses the cache for non-GET requests", async () => {
        const { app, store, handler } = build();
        const first = await app.request("/demo", { method: "POST" });
        await app.request("/demo", { method: "POST" });

        expect(xCache(first)).toBeNull();
        expect(handler).toHaveBeenCalledTimes(2);
        expect(store.size).toBe(0);
    });

    it("still answers when the cache store is down", async () => {
        const broken: CacheStore = {
            get: async () => {
                throw new Error("cache down");
            },
            put: async () => {
                throw new Error("cache down");
            },
        };
        const { app, handler } = build(200, broken);

        const first = await app.request("/demo");
        const second = await app.request("/demo");

        expect(first.status).toBe(200);
        expect(second.status).toBe(200);
        expect(handler).toHaveBeenCalledTimes(2);
    });
});
