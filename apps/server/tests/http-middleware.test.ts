import type { AppContext } from "@lib/core/context";
import { ServiceUnavailableError, UnauthorizedError } from "@lib/core/errors";
import { AdminGuard } from "@lib/http/admin-guard";
import { errorHandler } from "@lib/http/error-handler";
import { adminNoStore, publicCacheHeaders } from "@lib/http/portfolio.middleware";
import { Hono } from "hono";
import { describe, expect, it } from "vitest";

const TOKEN = "t".repeat(24);
const req = (authorization?: string) =>
    new Request("http://localhost/", authorization === undefined ? {} : { headers: { Authorization: authorization } });

describe("AdminGuard (decision table: token configured? x header)", () => {
    describe("server side token (configuration partitions)", () => {
        it.each([
            ["undefined", undefined],
            ["an empty string", ""],
            ["1 character", "t"],
            ["23 characters (just below the minimum)", "t".repeat(23)],
        ])(
            "fails closed with ServiceUnavailableError when the token is %s, even with a matching header",
            async (_l, token) => {
                const guard = new AdminGuard(token);
                await expect(guard.assert(req(`Bearer ${token ?? ""}`))).rejects.toBeInstanceOf(
                    ServiceUnavailableError,
                );
            },
        );

        it.each([24, 25, 64, 200])("accepts a %i character token with a matching header", async (length) => {
            const token = "t".repeat(length);
            await expect(new AdminGuard(token).assert(req(`Bearer ${token}`))).resolves.toBeUndefined();
        });
    });

    describe("request header (authentication partitions)", () => {
        const guard = new AdminGuard(TOKEN);

        it("accepts the exact bearer token", async () => {
            await expect(guard.assert(req(`Bearer ${TOKEN}`))).resolves.toBeUndefined();
        });

        it.each([
            ["no Authorization header", undefined],
            ["an empty header", ""],
            ["the scheme only", "Bearer"],
            ["the scheme and a space only", "Bearer "],
            ["the token without a scheme", TOKEN],
            ["the Basic scheme", `Basic ${TOKEN}`],
            ["a lowercase scheme", `bearer ${TOKEN}`],
            ["a double space before the token", `Bearer  ${TOKEN}`],
            ["a wrong token of the same length", `Bearer ${"x".repeat(24)}`],
            ["a token one character too short", `Bearer ${TOKEN.slice(1)}`],
            ["a token one character too long", `Bearer ${TOKEN}x`],
            ["a token that differs only in its last character", `Bearer ${TOKEN.slice(0, -1)}u`],
            ["a token that differs only in its first character", `Bearer u${TOKEN.slice(1)}`],
            ["a very long token", `Bearer ${"t".repeat(10_000)}`],
        ])("rejects %s with UnauthorizedError", async (_label, header) => {
            await expect(guard.assert(req(header))).rejects.toBeInstanceOf(UnauthorizedError);
        });
    });

    it("checks configuration before the request (503 beats 401)", async () => {
        await expect(new AdminGuard(undefined).assert(req())).rejects.toBeInstanceOf(ServiceUnavailableError);
    });
});

describe("publicCacheHeaders (decision table: method x status)", () => {
    function build() {
        const app = new Hono<AppContext>();
        app.use("*", publicCacheHeaders);
        app.get("/ok", (c) => c.json({}));
        app.get("/created", (c) => c.json({}, 201));
        app.get("/missing", (c) => c.json({}, 404));
        app.get("/boom", () => {
            throw new Error("x");
        });
        app.post("/ok", (c) => c.json({}));
        app.onError(errorHandler);
        return app;
    }

    it("adds a short public cache policy to a successful GET", async () => {
        const res = await build().request("/ok");
        const policy = res.headers.get("Cache-Control") ?? "";

        expect(policy).toContain("public");
        expect(policy).toContain("max-age=60");
        expect(policy).toContain("s-maxage=300");
        expect(policy).toContain("stale-while-revalidate=600");
    });

    it.each([
        ["GET 201", "/created", "GET"],
        ["GET 404", "/missing", "GET"],
        ["GET 500", "/boom", "GET"],
        ["POST 200", "/ok", "POST"],
    ])("adds no Cache-Control to %s", async (_label, path, method) => {
        const res = await build().request(path, { method });
        expect(res.headers.get("Cache-Control")).toBeNull();
    });
});

describe("adminNoStore", () => {
    function build() {
        const app = new Hono<AppContext>();
        app.use("/admin/*", adminNoStore);
        app.get("/admin/ok", (c) => c.json({}));
        app.get("/admin/created", (c) => c.json({}, 201));
        app.get("/admin/denied", () => {
            throw new UnauthorizedError();
        });
        app.get("/admin/unavailable", () => {
            throw new ServiceUnavailableError();
        });
        app.get("/public/ok", (c) => c.json({}));
        app.onError(errorHandler);
        return app;
    }

    it.each([
        ["200", "/admin/ok"],
        ["201", "/admin/created"],
        ["401", "/admin/denied"],
        ["503", "/admin/unavailable"],
    ])("sends no-store on a %s admin response", async (_label, path) => {
        const res = await build().request(path);
        expect(res.headers.get("Cache-Control")).toBe("no-store");
    });

    it("does not touch routes outside /admin", async () => {
        const res = await build().request("/public/ok");
        expect(res.headers.get("Cache-Control")).toBeNull();
    });
});
