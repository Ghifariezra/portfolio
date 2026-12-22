import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app";
import { MemoryCacheStore } from "../helpers/memory-cache-store";

const env = {
    GITHUB_TOKEN: "test-token",
    GITHUB_USERNAME: "Ghifariezra",
};

const issue = (over: Record<string, unknown> = {}) => ({
    number: 824,
    title: "refactor: name the repeated Ink wrap value",
    url: "https://github.com/flisk-sh/tdk-cli-core/issues/824",
    closedAt: "2026-10-14T10:00:00Z",
    stateReason: "COMPLETED",
    author: { login: "kburym" },
    labels: { nodes: [{ name: "area: tui" }, { name: "hacktoberfest" }] },
    repository: {
        nameWithOwner: "flisk-sh/tdk-cli-core",
        url: "https://github.com/flisk-sh/tdk-cli-core",
        description: "d",
        isPrivate: false,
        stargazerCount: 10,
        primaryLanguage: { name: "TypeScript" },
    },
    closedByPullRequestsReferences: {
        nodes: [
            {
                number: 1102,
                title: "refactor: name the wrap value",
                url: "https://github.com/flisk-sh/tdk-cli-core/pull/1102",
                state: "MERGED",
                merged: true,
                mergedAt: "2026-10-14T09:00:00Z",
                author: { login: "Ghifariezra" },
            },
        ],
    },
    ...over,
});

function mockGraphql(nodes: unknown[]) {
    return vi
        .spyOn(globalThis, "fetch")
        .mockImplementation(async () => new Response(JSON.stringify({ data: { search: { nodes } } })));
}

function mockFailure(status: number) {
    return vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(null, { status }));
}

// store baru per test, supaya hasil cache tidak bocor antar test
const newApp = () => createApp({ cacheStore: new MemoryCacheStore() });

afterEach(() => vi.restoreAllMocks());

describe("GET /contributions/issues", () => {
    it("returns closed issues with repo and closing PR, newest first", async () => {
        mockGraphql([
            issue({ number: 816, closedAt: "2026-10-10T10:00:00Z" }),
            issue({ number: 824, closedAt: "2026-10-14T10:00:00Z" }),
        ]);
        const res = await newApp().request("/contributions/issues", {}, env);
        const body = (await res.json()) as { total: number; issues: { number: number }[] };

        expect(res.status).toBe(200);
        expect(body.total).toBe(2);
        expect(body.issues.map((i) => i.number)).toEqual([824, 816]);
        expect(body.issues[0]).toMatchObject({
            title: "refactor: name the repeated Ink wrap value",
            author: "kburym",
            labels: ["area: tui", "hacktoberfest"],
            repo: { name: "flisk-sh/tdk-cli-core", stars: 10, language: "TypeScript" },
            pullRequests: [{ number: 1102, merged: true, author: "Ghifariezra" }],
        });
    });

    it("queries GitHub with the assignee from env and an authenticated GraphQL request", async () => {
        const spy = mockGraphql([]);
        await newApp().request("/contributions/issues", {}, env);

        const [url, init] = spy.mock.calls[0] ?? [];
        const body = JSON.parse(String(init?.body));

        expect(String(url)).toBe("https://api.github.com/graphql");
        expect(body.variables.q).toBe("assignee:Ghifariezra is:issue is:closed is:public -user:Ghifariezra");
        expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer test-token");
    });

    it("drops private repos, not-planned issues, and non-issue nodes", async () => {
        mockGraphql([
            issue({ number: 1 }),
            issue({ number: 2, repository: { ...issue().repository, isPrivate: true } }),
            issue({ number: 3, stateReason: "NOT_PLANNED" }),
            {},
            null,
        ]);
        const res = await newApp().request("/contributions/issues", {}, env);
        const body = (await res.json()) as { total: number; issues: { number: number }[] };

        expect(body.total).toBe(1);
        expect(body.issues[0]?.number).toBe(1);
    });

    it("returns an empty list when nothing matches", async () => {
        mockGraphql([]);
        const res = await newApp().request("/contributions/issues", {}, env);

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ total: 0, issues: [] });
    });

    it("returns 502 when GitHub fails", async () => {
        mockFailure(500);
        const res = await newApp().request("/contributions/issues", {}, env);
        expect(res.status).toBe(502);
    });

    it("returns 502 when GraphQL answers 200 with errors", async () => {
        vi.spyOn(globalThis, "fetch").mockImplementation(
            async () => new Response(JSON.stringify({ errors: [{ message: "boom" }] })),
        );
        const res = await newApp().request("/contributions/issues", {}, env);
        expect(res.status).toBe(502);
    });

    it("returns 500 when env is incomplete", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        const res = await newApp().request("/contributions/issues", {}, { ...env, GITHUB_TOKEN: "" });
        expect(res.status).toBe(500);
    });
});

describe("GET /contributions/issues caching", () => {
    it("serves the second request from cache without calling GitHub again", async () => {
        const spy = mockGraphql([issue()]);
        const app = newApp();

        const first = await app.request("/contributions/issues", {}, env);
        const callsAfterFirst = spy.mock.calls.length;
        const second = await app.request("/contributions/issues", {}, env);

        expect(first.headers.get("X-Cache")).toBe("MISS");
        expect(second.headers.get("X-Cache")).toBe("HIT");
        expect(await second.json()).toEqual(await first.json());
        expect(spy.mock.calls.length).toBe(callsAfterFirst);
    });

    it("does not cache an upstream failure", async () => {
        const app = newApp();

        mockFailure(500);
        expect((await app.request("/contributions/issues", {}, env)).status).toBe(502);

        mockGraphql([issue()]);
        const recovered = await app.request("/contributions/issues", {}, env);

        expect(recovered.status).toBe(200);
        expect(recovered.headers.get("X-Cache")).toBe("MISS");
    });
});
