import type { AppContext } from "@lib/core/context";
import { GithubController, isValidRepoName } from "@lib/modules/github/github.controller";
import type { GithubService } from "@lib/modules/github/github.service";
import { Hono } from "hono";
import { describe, expect, it, vi } from "vitest";

function build(result: unknown) {
    const getPublicRepo = vi.fn(async () => result);
    const createService = vi.fn(() => ({ getPublicRepo }) as unknown as GithubService);
    const controller = new GithubController(createService);

    const app = new Hono<AppContext>();
    app.use(async (c, next) => {
        c.set("config", {
            GITHUB_TOKEN: "tok",
            GITHUB_USERNAME: "Ghifariezra",
        } as AppContext["Variables"]["config"]);
        await next();
    });
    app.get("/:repo", controller.getProject);

    return { app, getPublicRepo, createService };
}

describe("GithubController.getProject", () => {
    it("returns 400 and never creates a service for an invalid repo name", async () => {
        const { app, createService } = build({});
        const res = await app.request("/bad%20name");
        expect(res.status).toBe(400);
        expect(createService).not.toHaveBeenCalled();
    });

    it("returns 404 when the service returns null", async () => {
        const { app } = build(null);
        const res = await app.request("/demo");
        expect(res.status).toBe(404);
    });

    it("returns 200 and uses the owner from env, not from the URL", async () => {
        const { app, getPublicRepo, createService } = build({ name: "demo" });
        const res = await app.request("/demo");

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ name: "demo" });
        expect(createService).toHaveBeenCalledWith("tok");
        expect(getPublicRepo).toHaveBeenCalledWith("Ghifariezra", "demo");
    });
});

describe("isValidRepoName", () => {
    it.each([".", "..", "", "a b", "a/b", "a".repeat(101)])("rejects %j", (name) => {
        expect(isValidRepoName(name)).toBe(false);
    });

    it.each(["a", "demo", "my-repo_1.0", "a".repeat(100)])("accepts %j", (name) => {
        expect(isValidRepoName(name)).toBe(true);
    });
});
