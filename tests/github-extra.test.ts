import type { FetchFn } from "@lib/core/fetch";
import { GithubApiError, GithubClient } from "@lib/modules/github/github.client";
import { GithubService } from "@lib/modules/github/github.service";
import { describe, expect, it, vi } from "vitest";

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const baseRepo = {
    name: "demo",
    html_url: "https://github.com/o/demo",
    description: "about",
    homepage: "https://demo.example.com",
    topics: ["qa"],
    license: { spdx_id: "MIT" },
    stargazers_count: 3,
    forks_count: 1,
    archived: false,
    fork: false,
    private: false,
    visibility: "public",
    default_branch: "main",
    pushed_at: "2026-10-01T00:00:00Z",
};

interface Options {
    repo?: unknown;
    repoStatus?: number;
    readmeStatus?: number;
    languages?: Record<string, number>;
    languagesStatus?: number;
    contributorsStatus?: number;
    token?: string;
}

function build(opts: Options = {}) {
    const fetchFn = vi.fn<FetchFn>(async (input) => {
        const url = String(input);
        if (url.endsWith("/readme")) {
            return opts.readmeStatus ? new Response(null, { status: opts.readmeStatus }) : new Response("# r");
        }
        if (url.endsWith("/languages")) {
            return opts.languagesStatus
                ? new Response(null, { status: opts.languagesStatus })
                : json(opts.languages ?? { TypeScript: 100 });
        }
        if (url.includes("/contributors")) {
            return opts.contributorsStatus ? new Response(null, { status: opts.contributorsStatus }) : json([]);
        }
        return opts.repoStatus ? new Response(null, { status: opts.repoStatus }) : json(opts.repo ?? baseRepo);
    });
    const client = new GithubClient(opts.token, fetchFn);
    return { fetchFn, client, service: new GithubService(client) };
}

const headersOf = (fetchFn: ReturnType<typeof build>["fetchFn"], index = 0) =>
    (fetchFn.mock.calls[index][1]?.headers ?? {}) as Record<string, string>;

describe("GithubClient request headers", () => {
    it("always sends the API version, a User-Agent and a JSON Accept header", async () => {
        const { client, fetchFn } = build();
        await client.getRepo("o", "r");

        expect(headersOf(fetchFn)).toMatchObject({
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "portfolio-api",
        });
    });

    it("sends the bearer token when one is configured", async () => {
        const { client, fetchFn } = build({ token: "tok" });
        await client.getRepo("o", "r");

        expect(headersOf(fetchFn).Authorization).toBe("Bearer tok");
    });

    it("omits Authorization entirely when there is no token", async () => {
        const { client, fetchFn } = build();
        await client.getRepo("o", "r");

        expect("Authorization" in headersOf(fetchFn)).toBe(false);
    });

    it("asks for the raw media type only on the README call", async () => {
        const { client, fetchFn } = build();
        await client.getReadme("o", "r");
        await client.getLanguages("o", "r");

        expect(headersOf(fetchFn, 0).Accept).toBe("application/vnd.github.raw+json");
        expect(headersOf(fetchFn, 1).Accept).toBe("application/vnd.github+json");
    });

    it("requests 100 contributors per page", async () => {
        const { client, fetchFn } = build();
        await client.getContributors("o", "r");

        expect(String(fetchFn.mock.calls[0][0])).toBe("https://api.github.com/repos/o/r/contributors?per_page=100");
    });
});

describe("GithubClient status handling (decision table: endpoint x status)", () => {
    it.each([
        ["getRepo", 404, null],
        ["getReadme", 404, null],
    ] as const)("%s maps %i to null", async (method, status, expected) => {
        const { client } = build({ repoStatus: status, readmeStatus: status });
        expect(await client[method]("o", "r")).toBe(expected);
    });

    it("getContributors maps 204 to an empty list", async () => {
        const { client } = build({ contributorsStatus: 204 });
        expect(await client.getContributors("o", "r")).toEqual([]);
    });

    it.each([401, 403, 429, 500, 502])("getRepo throws GithubApiError for %i", async (status) => {
        const { client } = build({ repoStatus: status });
        await expect(client.getRepo("o", "r")).rejects.toMatchObject({ name: "GithubApiError", status });
    });

    it("getReadme throws for a server error", async () => {
        const { client } = build({ readmeStatus: 500 });
        await expect(client.getReadme("o", "r")).rejects.toBeInstanceOf(GithubApiError);
    });

    it("getLanguages throws on any non-2xx (including 404)", async () => {
        const { client } = build({ languagesStatus: 404 });
        await expect(client.getLanguages("o", "r")).rejects.toMatchObject({ status: 404 });
    });

    it("getContributors throws for a server error", async () => {
        const { client } = build({ contributorsStatus: 500 });
        await expect(client.getContributors("o", "r")).rejects.toBeInstanceOf(GithubApiError);
    });
});

describe("GithubService.getPublicRepo: visibility (decision table: private x visibility)", () => {
    it.each([
        [false, "public", true],
        [false, "internal", false],
        [false, "private", false],
        [false, undefined, false],
        [true, "public", false],
        [true, "private", false],
        [true, undefined, false],
    ])("private=%j visibility=%j -> returned: %s", async (isPrivate, visibility, expected) => {
        const { service } = build({ repo: { ...baseRepo, private: isPrivate, visibility } });
        const result = await service.getPublicRepo("o", "demo");

        expect(result !== null).toBe(expected);
    });
});

describe("GithubService.getPublicRepo: mapping", () => {
    it("maps repository metadata", async () => {
        const { service } = build();
        const r = await service.getPublicRepo("o", "demo");

        expect(r).toMatchObject({
            name: "demo",
            url: "https://github.com/o/demo",
            about: "about",
            homepage: "https://demo.example.com",
            topics: ["qa"],
            license: "MIT",
            stars: 3,
            forks: 1,
            archived: false,
            isFork: false,
            defaultBranch: "main",
            pushedAt: "2026-10-01T00:00:00Z",
        });
    });

    it("defaults missing optional fields (topics -> [], license -> null)", async () => {
        const { topics: _t, ...withoutTopics } = baseRepo;
        const { service } = build({ repo: { ...withoutTopics, license: null, description: null, homepage: null } });
        const r = await service.getPublicRepo("o", "demo");

        expect(r).toMatchObject({ topics: [], license: null, about: null, homepage: null });
    });

    it("reflects archived and fork flags", async () => {
        const { service } = build({ repo: { ...baseRepo, archived: true, fork: true } });
        const r = await service.getPublicRepo("o", "demo");

        expect(r).toMatchObject({ archived: true, isFork: true });
    });

    it("does not request README, languages or contributors for a missing repo", async () => {
        const { service, fetchFn } = build({ repoStatus: 404 });

        expect(await service.getPublicRepo("o", "nope")).toBeNull();
        expect(fetchFn).toHaveBeenCalledTimes(1);
    });

    it("fails the whole request when a secondary call fails (no partial data)", async () => {
        const { service } = build({ languagesStatus: 500 });
        await expect(service.getPublicRepo("o", "demo")).rejects.toBeInstanceOf(GithubApiError);
    });
});

describe("GithubService.getPublicRepo: language percentages", () => {
    const languagesOf = async (languages: Record<string, number>) =>
        (await build({ languages }).service.getPublicRepo("o", "demo"))?.languages;

    it("returns an empty list when the repo has no detected languages", async () => {
        expect(await languagesOf({})).toEqual([]);
    });

    it("reports 100 for a single language", async () => {
        expect(await languagesOf({ TypeScript: 123 })).toEqual([{ name: "TypeScript", percent: 100 }]);
    });

    it("avoids dividing by zero when every language has 0 bytes", async () => {
        expect(await languagesOf({ A: 0, B: 0 })).toEqual([
            { name: "A", percent: 0 },
            { name: "B", percent: 0 },
        ]);
    });

    it("rounds to one decimal and sorts from largest to smallest", async () => {
        expect(await languagesOf({ A: 1, B: 2 })).toEqual([
            { name: "B", percent: 66.7 },
            { name: "A", percent: 33.3 },
        ]);
    });

    it("keeps a tiny share visible with one decimal precision", async () => {
        const result = await languagesOf({ Big: 9990, Tiny: 10 });
        expect(result).toEqual([
            { name: "Big", percent: 99.9 },
            { name: "Tiny", percent: 0.1 },
        ]);
    });
});
