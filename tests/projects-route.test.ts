import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { MemoryCacheStore } from "./helpers/memory-cache-store";

const env = {
    GITHUB_TOKEN: "test-token",
    GITHUB_USERNAME: "Ghifariezra",
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "k",
    JWT_SECRET: "x".repeat(32),
};

const publicRepo = {
    name: "demo",
    html_url: "https://github.com/Ghifariezra/demo",
    description: "d",
    homepage: null,
    topics: [],
    license: null,
    stargazers_count: 0,
    forks_count: 0,
    archived: false,
    fork: false,
    private: false,
    visibility: "public",
    default_branch: "main",
    pushed_at: "2026-10-01T00:00:00Z",
};

function mockGithub(repo: unknown, repoStatus = 200) {
    return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
        const url = String(input);
        if (url.endsWith("/readme")) return new Response("# demo");
        if (url.endsWith("/languages")) {
            return new Response(JSON.stringify({ TypeScript: 100 }));
        }
        if (url.includes("/contributors")) return new Response("[]");
        return repoStatus === 200 ? new Response(JSON.stringify(repo)) : new Response(null, { status: repoStatus });
    });
}

// store baru per test, supaya hasil cache tidak bocor antar test
const newApp = () => createApp({ cacheStore: new MemoryCacheStore() });

afterEach(() => vi.restoreAllMocks());

describe("GET /projects/:repo", () => {
    it("returns 200 with project data for a public repo", async () => {
        mockGithub(publicRepo);
        const res = await newApp().request("/projects/demo", {}, env);

        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject({ name: "demo", readme: "# demo" });
    });

    it("returns 404 for a private repo", async () => {
        mockGithub({ ...publicRepo, private: true, visibility: "private" });
        const res = await newApp().request("/projects/demo", {}, env);
        expect(res.status).toBe(404);
    });

    it("returns 400 for an invalid repo name without calling GitHub", async () => {
        const spy = mockGithub(publicRepo);
        const res = await newApp().request("/projects/bad%20name", {}, env);

        expect(res.status).toBe(400);
        expect(spy).not.toHaveBeenCalled();
    });

    it("returns 502 when GitHub fails", async () => {
        mockGithub(null, 500);
        const res = await newApp().request("/projects/demo", {}, env);
        expect(res.status).toBe(502);
    });

    it("returns 500 when env is incomplete", async () => {
        const res = await newApp().request("/projects/demo", {}, { ...env, GITHUB_TOKEN: "" });
        expect(res.status).toBe(500);
    });
});

describe("GET /projects/:repo caching", () => {
    it("serves the second request from cache without calling GitHub again", async () => {
        const spy = mockGithub(publicRepo);
        const app = newApp();

        const first = await app.request("/projects/demo", {}, env);
        const callsAfterFirst = spy.mock.calls.length;
        const second = await app.request("/projects/demo", {}, env);

        expect(first.headers.get("X-Cache")).toBe("MISS");
        expect(second.headers.get("X-Cache")).toBe("HIT");
        expect(await second.json()).toEqual(await first.json());
        expect(spy.mock.calls.length).toBe(callsAfterFirst);
    });

    it("caches a 404 briefly so unknown names do not keep hitting GitHub", async () => {
        const spy = mockGithub({ ...publicRepo, private: true, visibility: "private" });
        const app = newApp();

        await app.request("/projects/demo", {}, env);
        const callsAfterFirst = spy.mock.calls.length;
        const second = await app.request("/projects/demo", {}, env);

        expect(second.status).toBe(404);
        expect(second.headers.get("X-Cache")).toBe("HIT");
        expect(spy.mock.calls.length).toBe(callsAfterFirst);
    });

    it("does not cache an upstream failure", async () => {
        const app = newApp();

        mockGithub(null, 500);
        expect((await app.request("/projects/demo", {}, env)).status).toBe(502);

        mockGithub(publicRepo);
        const recovered = await app.request("/projects/demo", {}, env);

        expect(recovered.status).toBe(200);
        expect(recovered.headers.get("X-Cache")).toBe("MISS");
    });
});
