import { afterEach, describe, expect, it, vi } from "vitest";
import app from "../src/index";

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

afterEach(() => vi.restoreAllMocks());

describe("GET /projects/:repo", () => {
    it("returns 200 with project data for a public repo", async () => {
        mockGithub(publicRepo);
        const res = await app.request("/projects/demo", {}, env);
        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject({ name: "demo", readme: "# demo" });
    });

    it("returns 404 for a private repo", async () => {
        mockGithub({ ...publicRepo, private: true, visibility: "private" });
        const res = await app.request("/projects/demo", {}, env);
        expect(res.status).toBe(404);
    });

    it("returns 400 for an invalid repo name without calling GitHub", async () => {
        const spy = mockGithub(publicRepo);
        const res = await app.request("/projects/bad%20name", {}, env);
        expect(res.status).toBe(400);
        expect(spy).not.toHaveBeenCalled();
    });

    it("returns 502 when GitHub fails", async () => {
        mockGithub(null, 500);
        const res = await app.request("/projects/demo", {}, env);
        expect(res.status).toBe(502);
    });

    it("returns 500 when env is incomplete", async () => {
        const res = await app.request("/projects/demo", {}, { ...env, GITHUB_TOKEN: "" });
        expect(res.status).toBe(500);
    });
});
