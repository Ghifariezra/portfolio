import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app";
import { MemoryCacheStore } from "../helpers/memory-cache-store";

const env = {
    GITHUB_TOKEN: "test-token",
    GITHUB_USERNAME: "Ghifariezra",
};

const ASSIGNED_QUERY = "assignee:Ghifariezra is:issue is:closed is:public -user:Ghifariezra";
const PR_QUERY = "author:Ghifariezra is:pr is:merged is:public -user:Ghifariezra";

const repo = (over: Record<string, unknown> = {}) => ({
    nameWithOwner: "yakew7/DesignHub",
    url: "https://github.com/yakew7/DesignHub",
    description: "local-first design and brand toolkit",
    isPrivate: false,
    stargazerCount: 12,
    primaryLanguage: { name: "TypeScript" },
    ...over,
});

const closingIssue = (over: Record<string, unknown> = {}) => ({
    number: 334,
    title: "Testing: Playwright test for the Brand DNA key panel",
    url: "https://github.com/yakew7/DesignHub/issues/334",
    closedAt: "2026-10-21T08:00:00Z",
    stateReason: "COMPLETED",
    author: { login: "yakew7" },
    labels: { nodes: [{ name: "testing" }, { name: "area: brand-dna" }] },
    repository: repo(),
    ...over,
});

const pr339 = {
    number: 339,
    title: "test(e2e): cover the Brand DNA AI key panel",
    url: "https://github.com/yakew7/DesignHub/pull/339",
    state: "MERGED",
    merged: true,
    mergedAt: "2026-10-21T08:00:00Z",
    author: { login: "Ghifariezra" },
};

const mergedPr = (closes: unknown[], over: Record<string, unknown> = {}) => ({
    ...pr339,
    closingIssuesReferences: { nodes: closes },
    ...over,
});

const assignedIssue = (over: Record<string, unknown> = {}) => ({
    ...closingIssue(),
    closedByPullRequestsReferences: { nodes: [pr339] },
    ...over,
});

interface Sources {
    assigned?: unknown[];
    prs?: unknown[];
    prStatus?: number;
}

// Answers each GraphQL search by its query string, so both sources can return different data.
function mockGithub({ assigned = [], prs = [], prStatus }: Sources = {}) {
    return vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
        const { variables } = JSON.parse(String(init?.body));
        const isAssigned = variables.q === ASSIGNED_QUERY;
        if (!isAssigned && prStatus) return new Response(null, { status: prStatus });
        return new Response(JSON.stringify({ data: { search: { nodes: isAssigned ? assigned : prs } } }));
    });
}

const newApp = () => createApp({ cacheStore: new MemoryCacheStore() });

interface Body {
    total: number;
    issues: { number: number; repo: { name: string }; pullRequests: { number: number }[] }[];
}

const get = async (app = newApp()) => {
    const res = await app.request("/contributions/issues", {}, env);
    return { res, body: (await res.json()) as Body };
};

afterEach(() => vi.restoreAllMocks());

describe("GET /contributions/issues with issues closed by own PR", () => {
    it("lists an issue that was never assigned when the own merged PR closed it", async () => {
        mockGithub({ prs: [mergedPr([closingIssue()])] });
        const { res, body } = await get();

        expect(res.status).toBe(200);
        expect(body.total).toBe(1);
        expect(body.issues[0]).toMatchObject({
            number: 334,
            repo: { name: "yakew7/DesignHub" },
            pullRequests: [{ number: 339, merged: true, author: "Ghifariezra" }],
        });
    });

    it("returns a single entry when the issue is both assigned and closed by the own PR", async () => {
        mockGithub({ assigned: [assignedIssue()], prs: [mergedPr([closingIssue()])] });
        const { body } = await get();

        expect(body.total).toBe(1);
        expect(body.issues[0]?.pullRequests.map((p) => p.number)).toEqual([339]);
    });

    it("merges assigned issues and PR-only issues, newest first", async () => {
        mockGithub({
            assigned: [
                assignedIssue({
                    number: 816,
                    closedAt: "2026-10-15T11:23:43Z",
                    repository: repo({ nameWithOwner: "flisk-sh/flisk" }),
                }),
            ],
            prs: [mergedPr([closingIssue()])],
        });
        const { body } = await get();

        expect(body.issues.map((i) => i.number)).toEqual([334, 816]);
    });

    it("ignores a merged PR that closes no issue", async () => {
        mockGithub({ prs: [mergedPr([])] });
        const { body } = await get();

        expect(body).toEqual({ total: 0, issues: [] });
    });

    it("drops private repos and not-planned issues found through the PR", async () => {
        mockGithub({
            prs: [
                mergedPr([
                    closingIssue({ number: 1 }),
                    closingIssue({ number: 2, repository: repo({ isPrivate: true }) }),
                    closingIssue({ number: 3, stateReason: "NOT_PLANNED" }),
                    closingIssue({ number: 4, closedAt: null, stateReason: null }),
                ]),
            ],
        });
        const { body } = await get();

        expect(body.issues.map((i) => i.number)).toEqual([1]);
    });
});

describe("GET /contributions/issues GitHub requests", () => {
    it("sends the assignee query and the own PR query, both authenticated", async () => {
        const spy = mockGithub();
        await get();

        const sent = spy.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).variables.q);
        expect(sent).toHaveLength(2);
        expect(sent).toContain(ASSIGNED_QUERY);
        expect(sent).toContain(PR_QUERY);
        for (const [, init] of spy.mock.calls) {
            expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer test-token");
        }
    });
});

describe("GET /contributions/issues failures of the PR source", () => {
    it("returns 502 when only the PR search fails", async () => {
        mockGithub({ assigned: [assignedIssue()], prStatus: 500 });
        const { res } = await get();

        expect(res.status).toBe(502);
    });

    it("does not cache that failure and recovers on the next request", async () => {
        const app = newApp();

        mockGithub({ prStatus: 500 });
        expect((await get(app)).res.status).toBe(502);

        vi.restoreAllMocks();
        mockGithub({ prs: [mergedPr([closingIssue()])] });
        const recovered = await get(app);

        expect(recovered.res.status).toBe(200);
        expect(recovered.res.headers.get("X-Cache")).toBe("MISS");
        expect(recovered.body.total).toBe(1);
    });

    it("serves the second request from cache without calling GitHub again", async () => {
        const spy = mockGithub({ prs: [mergedPr([closingIssue()])] });
        const app = newApp();

        await get(app);
        const callsAfterFirst = spy.mock.calls.length;
        const second = await get(app);

        expect(second.res.headers.get("X-Cache")).toBe("HIT");
        expect(spy.mock.calls.length).toBe(callsAfterFirst);
    });
});
