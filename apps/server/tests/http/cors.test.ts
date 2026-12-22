import type { AppContext } from "@lib/core/context";
import { UnauthorizedError } from "@lib/core/errors";
import { corsMiddleware, parseOrigins } from "@lib/http/cors";
import { errorHandler } from "@lib/http/error-handler";
import { cacheResponses } from "@lib/middleware/cache";
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { MemoryCacheStore } from "../helpers/memory-cache-store";

const ORIGIN = "https://ezdev.xyz";
const OTHER = "https://www.ezdev.xyz";
const EVIL = "https://evil.example";
const env = { ALLOWED_ORIGINS: `${ORIGIN}, ${OTHER}/` };

function build(store = new MemoryCacheStore()) {
    const app = new Hono<AppContext>();
    app.use("*", corsMiddleware);
    app.get("/demo", cacheResponses({ store, ttlByStatus: { 200: 600 } }), (c) => c.json({ ok: true }));
    app.get("/denied", () => {
        throw new UnauthorizedError();
    });
    app.onError(errorHandler);
    return { app, store };
}

type App = ReturnType<typeof build>["app"];

const get = (app: App, path: string, origin?: string, e: object = env) =>
    app.request(path, origin ? { headers: { Origin: origin } } : {}, e);

const acao = (res: Response) => res.headers.get("Access-Control-Allow-Origin");

describe("parseOrigins", () => {
    it("splits on commas, trims, and drops trailing slashes", () => {
        expect(parseOrigins(" https://a.com , https://b.com/ ")).toEqual(["https://a.com", "https://b.com"]);
    });

    it.each([undefined, "", " , "])("returns an empty list for %j", (raw) => {
        expect(parseOrigins(raw)).toEqual([]);
    });

    it("never keeps a wildcard", () => {
        expect(parseOrigins("*, https://a.com")).toEqual(["https://a.com"]);
    });
});

describe("corsMiddleware", () => {
    it.each([ORIGIN, OTHER])("echoes the listed origin %s and varies on Origin", async (origin) => {
        const { app } = build();
        const res = await get(app, "/demo", origin);

        expect(acao(res)).toBe(origin);
        expect(res.headers.get("Vary")).toContain("Origin");
    });

    it("sends no CORS header to an unlisted origin or without an Origin header", async () => {
        const { app } = build();

        expect(acao(await get(app, "/demo", EVIL))).toBeNull();
        expect(acao(await get(app, "/demo"))).toBeNull();
    });

    it.each([undefined, "", "*"])("allows nobody when ALLOWED_ORIGINS is %j", async (raw) => {
        const { app } = build();
        const res = await get(app, "/demo", EVIL, { ALLOWED_ORIGINS: raw });

        expect(acao(res)).toBeNull();
    });

    it("answers a preflight for an admin-style request with 204", async () => {
        const { app } = build();
        const res = await app.request(
            "/demo",
            {
                method: "OPTIONS",
                headers: {
                    Origin: ORIGIN,
                    "Access-Control-Request-Method": "PUT",
                    "Access-Control-Request-Headers": "authorization,content-type",
                },
            },
            env,
        );

        expect(res.status).toBe(204);
        expect(acao(res)).toBe(ORIGIN);
        expect(res.headers.get("Access-Control-Allow-Methods")).toContain("PUT");
        expect(res.headers.get("Access-Control-Allow-Methods")).toContain("DELETE");
        expect(res.headers.get("Access-Control-Allow-Headers")?.toLowerCase()).toContain("authorization");
    });

    it("gives no CORS header on a preflight from an unlisted origin", async () => {
        const { app } = build();
        const res = await app.request(
            "/demo",
            { method: "OPTIONS", headers: { Origin: EVIL, "Access-Control-Request-Method": "GET" } },
            env,
        );

        expect(acao(res)).toBeNull();
    });

    it("keeps the CORS header on error responses so the browser can read them", async () => {
        const { app } = build();
        const res = await get(app, "/denied", ORIGIN);

        expect(res.status).toBe(401);
        expect(acao(res)).toBe(ORIGIN);
    });
});

describe("CORS together with the response cache", () => {
    it("does not store CORS or Vary headers in the cache", async () => {
        const { app, store } = build();
        await get(app, "/demo", ORIGIN);

        const stored = await store.get("http://localhost/demo");
        expect(stored).toBeDefined();
        expect(stored?.headers.get("Access-Control-Allow-Origin")).toBeNull();
        expect(stored?.headers.get("Vary")).toBeNull();
    });

    it("answers every origin with its own header on a cache HIT", async () => {
        const { app } = build();

        const first = await get(app, "/demo", ORIGIN);
        expect(first.headers.get("X-Cache")).toBe("MISS");
        expect(acao(first)).toBe(ORIGIN);

        const second = await get(app, "/demo", OTHER);
        expect(second.headers.get("X-Cache")).toBe("HIT");
        expect(acao(second)).toBe(OTHER);

        const unlisted = await get(app, "/demo", EVIL);
        expect(unlisted.headers.get("X-Cache")).toBe("HIT");
        expect(acao(unlisted)).toBeNull();

        const noOrigin = await get(app, "/demo");
        expect(noOrigin.headers.get("X-Cache")).toBe("HIT");
        expect(acao(noOrigin)).toBeNull();
    });
});
