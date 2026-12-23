import type { AppContext } from "@lib/core/context";
import { errorHandler } from "@lib/http/error-handler";
import { publicCacheHeaders, requireAdmin } from "@lib/http/portfolio.middleware";
import type { RouteModule } from "@lib/http/route-module";
import { createPortfolioRoutes } from "@lib/modules/portfolio/portfolio.routes";
import { Hono } from "hono";
import { afterEach, describe, expect, it, vi } from "vitest";

const demo: RouteModule = {
    path: "demo",
    buildPublic() {
        const r = new Hono<AppContext>();
        r.use("*", publicCacheHeaders);
        r.get("/", (c) => c.json({ data: [] }));
        return r;
    },
    buildAdmin() {
        const r = new Hono<AppContext>();
        r.use("*", requireAdmin);
        r.get("/", (c) => c.json({ data: [] }));
        return r;
    },
};

const TOKEN = "t".repeat(24);
const env = {
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "k",
    ADMIN_API_TOKEN: TOKEN,
};

function build() {
    const app = new Hono<AppContext>();
    app.route("/api/v1", createPortfolioRoutes([demo]));
    app.onError(errorHandler);
    return app;
}

const admin = (init: RequestInit = {}, e: object = env) => build().request("/api/v1/admin/demo", init, e);
const publicGet = (e: object = env) => build().request("/api/v1/public/demo", {}, e);
const withAuth = (value: string): RequestInit => ({ headers: { Authorization: value } });

afterEach(() => vi.restoreAllMocks());

describe("admin routes", () => {
    it("returns 200 with the correct bearer token and is never cacheable", async () => {
        const res = await admin(withAuth(`Bearer ${TOKEN}`));

        expect(res.status).toBe(200);
        expect(res.headers.get("Cache-Control")).toBe("no-store");
    });

    it("returns 401 without a token and still sends no-store", async () => {
        const res = await admin();

        expect(res.status).toBe(401);
        expect(res.headers.get("Cache-Control")).toBe("no-store");
    });

    it.each([
        ["a wrong token of the right length", `Bearer ${"x".repeat(24)}`],
        ["a token that is one character too long", `Bearer ${TOKEN}x`],
        ["an empty bearer value", "Bearer "],
        ["the token without a scheme", TOKEN],
        ["the Basic scheme", `Basic ${TOKEN}`],
        ["a lowercase scheme", `bearer ${TOKEN}`],
    ])("returns 401 for %s", async (_name, header) => {
        const res = await admin(withAuth(header));
        expect(res.status).toBe(401);
    });

    it("applies the token length boundary: 23 characters fail closed (503), 24 work", async () => {
        const short = "t".repeat(23);
        const tooShort = await admin(withAuth(`Bearer ${short}`), { ...env, ADMIN_API_TOKEN: short });
        expect(tooShort.status).toBe(503);

        const ok = await admin(withAuth(`Bearer ${TOKEN}`), { ...env, ADMIN_API_TOKEN: TOKEN });
        expect(ok.status).toBe(200);
    });

    it("fails closed with 503 when ADMIN_API_TOKEN is not set", async () => {
        const { ADMIN_API_TOKEN: _omit, ...withoutToken } = env;
        const res = await admin(withAuth(`Bearer ${TOKEN}`), withoutToken);

        expect(res.status).toBe(503);
        expect(res.headers.get("Cache-Control")).toBe("no-store");
    });

    it("returns 503 with no-store when the portfolio env is invalid", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        const res = await admin(withAuth(`Bearer ${TOKEN}`), { ...env, SUPABASE_URL: "not-a-url" });

        expect(res.status).toBe(503);
        expect(await res.json()).toEqual({ error: { message: "Portfolio API is not configured" } });
        expect(res.headers.get("Cache-Control")).toBe("no-store");
    });
});

describe("public routes", () => {
    it("returns 200 with a short public cache policy and never no-store", async () => {
        const res = await publicGet();
        const cacheControl = res.headers.get("Cache-Control") ?? "";

        expect(res.status).toBe(200);
        expect(cacheControl).toContain("public");
        expect(cacheControl).toContain("max-age=60");
        expect(cacheControl).not.toContain("no-store");
    });

    it("keeps working without ADMIN_API_TOKEN (only admin fails closed)", async () => {
        const { ADMIN_API_TOKEN: _omit, ...withoutToken } = env;
        expect((await publicGet(withoutToken)).status).toBe(200);
    });

    it("returns 503 when the portfolio env is invalid", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        const res = await publicGet({ ...env, SUPABASE_SERVICE_ROLE_KEY: "" });
        expect(res.status).toBe(503);
    });
});
