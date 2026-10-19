import { describe, expect, it, vi } from "vitest";
import type { FetchFn } from "../lib/core/fetch";
import { GithubApiError, GithubClient } from "../lib/modules/github/github.client";
import { GithubService } from "../lib/modules/github/github.service";

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
    });

const publicRepo = {
    name: "qa-mini-bootcamp-digtal-skola",
    html_url: "https://github.com/Ghifariezra/qa-mini-bootcamp-digtal-skola",
    description: "QA repo",
    homepage: null,
    topics: ["qa"],
    license: { spdx_id: "NOASSERTION" },
    stargazers_count: 2,
    forks_count: 0,
    archived: false,
    fork: false,
    private: false,
    visibility: "public",
    default_branch: "main",
    pushed_at: "2026-10-01T00:00:00Z",
};

interface Options {
    repoStatus?: number;
    readmeStatus?: number;
    contribStatus?: number;
}

function build(repo: unknown, opts: Options = {}) {
    const fetchFn = vi.fn<FetchFn>(async (input) => {
        const url = String(input);
        if (url.endsWith("/readme")) {
            return opts.readmeStatus === 404 ? new Response(null, { status: 404 }) : new Response("# Hello");
        }
        if (url.endsWith("/languages")) {
            return json({ JavaScript: 526, HTML: 428, CSS: 28, Less: 18 });
        }
        if (url.includes("/contributors")) {
            return opts.contribStatus === 204
                ? new Response(null, { status: 204 })
                : json([
                      {
                          login: "Ghifariezra",
                          avatar_url: "a",
                          html_url: "u",
                          contributions: 10,
                      },
                  ]);
        }
        return opts.repoStatus ? new Response(null, { status: opts.repoStatus }) : json(repo);
    });
    const service = new GithubService(new GithubClient("test-token", fetchFn));
    return { fetchFn, service };
}

describe("GithubService.getPublicRepo", () => {
    it("maps a public repo, sorts languages by percent", async () => {
        const { service } = build(publicRepo);
        const r = await service.getPublicRepo("Ghifariezra", "qa-mini-bootcamp-digtal-skola");

        expect(r?.languages[0]).toEqual({ name: "JavaScript", percent: 52.6 });
        expect(r?.languages.map((l) => l.name)).toEqual(["JavaScript", "HTML", "CSS", "Less"]);
        expect(r?.contributors).toEqual([{ login: "Ghifariezra", avatarUrl: "a", url: "u", contributions: 10 }]);
        expect(r?.readme).toBe("# Hello");
        expect(r?.topics).toEqual(["qa"]);
    });

    it("returns null for a private repo and stops after the first request", async () => {
        const { service, fetchFn } = build({
            ...publicRepo,
            private: true,
            visibility: "private",
        });
        expect(await service.getPublicRepo("Ghifariezra", "x")).toBeNull();
        expect(fetchFn).toHaveBeenCalledTimes(1);
    });

    it("treats a missing visibility field as not public", async () => {
        const { visibility: _omit, ...withoutVisibility } = publicRepo;
        const { service } = build(withoutVisibility);
        expect(await service.getPublicRepo("Ghifariezra", "x")).toBeNull();
    });

    it("returns null when the repo does not exist (404)", async () => {
        const { service } = build(null, { repoStatus: 404 });
        expect(await service.getPublicRepo("Ghifariezra", "nope")).toBeNull();
    });

    it("throws GithubApiError with the status on upstream errors", async () => {
        const { service } = build(null, { repoStatus: 500 });
        await expect(service.getPublicRepo("Ghifariezra", "x")).rejects.toMatchObject({
            name: "GithubApiError",
            status: 500,
        });
        await expect(service.getPublicRepo("Ghifariezra", "x")).rejects.toBeInstanceOf(GithubApiError);
    });

    it("returns readme null when the repo has no README (404)", async () => {
        const { service } = build(publicRepo, { readmeStatus: 404 });
        const r = await service.getPublicRepo("Ghifariezra", "x");
        expect(r?.readme).toBeNull();
    });

    it("returns an empty contributor list on 204 (empty repo)", async () => {
        const { service } = build(publicRepo, { contribStatus: 204 });
        const r = await service.getPublicRepo("Ghifariezra", "x");
        expect(r?.contributors).toEqual([]);
    });
});

describe("GithubClient requests", () => {
    it("sends the bearer token and encodes path segments", async () => {
        const { service, fetchFn } = build(publicRepo);
        await service.getPublicRepo("Ghifariezra", "a b/../c");

        const [url, init] = fetchFn.mock.calls[0];
        expect(String(url)).toBe("https://api.github.com/repos/Ghifariezra/a%20b%2F..%2Fc");
        expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer test-token");
    });
});
