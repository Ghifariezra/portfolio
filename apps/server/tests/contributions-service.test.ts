import type { RawClosedIssue, RawClosedIssuePr, RawClosingIssue, RawMergedPr } from "@lib/dto/github.dto";
import { ContributionsService } from "@lib/modules/contributions/contributions.service";
import type { GithubClient } from "@lib/modules/github/github.client";
import { describe, expect, it, vi } from "vitest";

const repo = (over: Partial<RawClosedIssue["repository"]> = {}): RawClosedIssue["repository"] => ({
    nameWithOwner: "o/r",
    url: "https://github.com/o/r",
    description: "about",
    isPrivate: false,
    stargazerCount: 5,
    primaryLanguage: { name: "TypeScript" },
    ...over,
});

const pr = (number = 10, over: Partial<RawClosedIssuePr> = {}): RawClosedIssuePr => ({
    number,
    title: `pr ${number}`,
    url: `https://github.com/o/r/pull/${number}`,
    state: "MERGED",
    merged: true,
    mergedAt: "2026-10-10T00:00:00Z",
    author: { login: "me" },
    ...over,
});

const issue = (number = 1, over: Partial<RawClosedIssue> = {}): RawClosedIssue => ({
    number,
    title: `issue ${number}`,
    url: `https://github.com/o/r/issues/${number}`,
    closedAt: "2026-10-10T00:00:00Z",
    stateReason: "COMPLETED",
    author: { login: "maintainer" },
    labels: { nodes: [{ name: "testing" }] },
    repository: repo(),
    closedByPullRequestsReferences: { nodes: [] },
    ...over,
});

function closing(number = 1, over: Partial<RawClosingIssue> = {}): RawClosingIssue {
    const { closedByPullRequestsReferences: _unused, ...rest } = issue(number);
    return { ...rest, ...over };
}

const mergedPr = (number: number, closes: (RawClosingIssue | null)[]): RawMergedPr => ({
    ...pr(number),
    closingIssuesReferences: { nodes: closes },
});

function build(assigned: RawClosedIssue[] = [], mergedPrs: RawMergedPr[] = []) {
    const client = {
        getClosedIssuesAssignedTo: vi.fn(async (_login: string) => assigned),
        getMergedPullRequestsBy: vi.fn(async (_login: string) => mergedPrs),
    };
    return { client, service: new ContributionsService(client as unknown as GithubClient) };
}

const keysOf = (r: { issues: { number: number; repo: { name: string } }[] }) =>
    r.issues.map((i) => `${i.repo.name}#${i.number}`);

describe("ContributionsService.getClosedIssues sources (decision table: assigned x closed by own merged PR)", () => {
    it.each([
        {
            name: "assigned, not linked to own PR",
            assigned: [issue(1)],
            prs: [],
            expected: ["o/r#1"],
        },
        {
            name: "not assigned, closed by own PR (unassigned contribution)",
            assigned: [],
            prs: [mergedPr(10, [closing(1)])],
            expected: ["o/r#1"],
        },
        {
            name: "assigned and closed by own PR (same issue)",
            assigned: [issue(1)],
            prs: [mergedPr(10, [closing(1)])],
            expected: ["o/r#1"],
        },
        {
            name: "neither assigned nor closed by own PR",
            assigned: [],
            prs: [],
            expected: [],
        },
    ])("$name -> $expected", async ({ assigned, prs, expected }) => {
        const { service } = build(assigned, prs);
        const result = await service.getClosedIssues("me");

        expect(keysOf(result)).toEqual(expected);
        expect(result.total).toBe(expected.length);
    });

    it("asks both sources for the same login", async () => {
        const { service, client } = build();
        await service.getClosedIssues("Ghifariezra");

        expect(client.getClosedIssuesAssignedTo).toHaveBeenCalledWith("Ghifariezra");
        expect(client.getMergedPullRequestsBy).toHaveBeenCalledWith("Ghifariezra");
    });

    it("maps repo, labels, author and the closing PR for an issue found only through a PR", async () => {
        const { service } = build(
            [],
            [mergedPr(339, [closing(334, { repository: repo({ nameWithOwner: "yakew7/DesignHub" }) })])],
        );
        const [first] = (await service.getClosedIssues("me")).issues;

        expect(first).toMatchObject({
            number: 334,
            author: "maintainer",
            labels: ["testing"],
            repo: { name: "yakew7/DesignHub", stars: 5, language: "TypeScript" },
            pullRequests: [{ number: 339, merged: true, author: "me" }],
        });
    });
});

describe("ContributionsService.getClosedIssues de-duplication (EP: key = owner/repo#number)", () => {
    it("returns one entry when the same issue comes from both sources", async () => {
        const { service } = build([issue(1)], [mergedPr(10, [closing(1)])]);
        const result = await service.getClosedIssues("me");

        expect(result.total).toBe(1);
    });

    it("keeps the same PR only once when both sources list it", async () => {
        const { service } = build(
            [issue(1, { closedByPullRequestsReferences: { nodes: [pr(10)] } })],
            [mergedPr(10, [closing(1)])],
        );
        const [first] = (await service.getClosedIssues("me")).issues;

        expect(first?.pullRequests.map((p) => p.number)).toEqual([10]);
    });

    it("keeps different PRs of the same issue from both sources", async () => {
        const { service } = build(
            [issue(1, { closedByPullRequestsReferences: { nodes: [pr(10, { author: { login: "other" } })] } })],
            [mergedPr(11, [closing(1)])],
        );
        const [first] = (await service.getClosedIssues("me")).issues;

        expect(first?.pullRequests.map((p) => p.number)).toEqual([10, 11]);
    });

    it("treats the same number in different repos as different issues", async () => {
        const other = repo({ nameWithOwner: "x/y", url: "https://github.com/x/y" });
        const { service } = build([issue(1)], [mergedPr(10, [closing(1, { repository: other })])]);
        const result = await service.getClosedIssues("me");

        expect(keysOf(result).sort()).toEqual(["o/r#1", "x/y#1"]);
    });

    it("treats different numbers in the same repo as different issues", async () => {
        const { service } = build([issue(1)], [mergedPr(10, [closing(2)])]);
        const result = await service.getClosedIssues("me");

        expect(keysOf(result).sort()).toEqual(["o/r#1", "o/r#2"]);
    });

    it("collapses the same issue listed twice in the assigned source", async () => {
        const { service } = build([issue(1), issue(1)]);
        const result = await service.getClosedIssues("me");

        expect(result.total).toBe(1);
    });
});

describe("ContributionsService.getClosedIssues closing issues per PR (BVA: 0, 1, 2 issues)", () => {
    it.each([
        { count: 0, closes: [] as (RawClosingIssue | null)[], expected: 0 },
        { count: 1, closes: [closing(1)], expected: 1 },
        { count: 2, closes: [closing(1), closing(2)], expected: 2 },
    ])("a merged PR closing $count issue(s) yields $expected entries", async ({ closes, expected }) => {
        const { service } = build([], [mergedPr(10, closes)]);
        const result = await service.getClosedIssues("me");

        expect(result.total).toBe(expected);
    });

    it("attaches the one PR to every issue it closes", async () => {
        const { service } = build([], [mergedPr(10, [closing(1), closing(2)])]);
        const { issues } = await service.getClosedIssues("me");

        expect(issues.map((i) => i.pullRequests.map((p) => p.number))).toEqual([[10], [10]]);
    });

    it("skips null entries in the closing issue list", async () => {
        const { service } = build([], [mergedPr(10, [null, closing(1), null])]);
        const result = await service.getClosedIssues("me");

        expect(keysOf(result)).toEqual(["o/r#1"]);
    });
});

describe("ContributionsService.getClosedIssues evidence filter (decision table: private x open x not planned)", () => {
    // Only the row with every flag false is real, public, completed work.
    it.each([
        { isPrivate: false, closedAt: "2026-10-10T00:00:00Z", stateReason: "COMPLETED", kept: true },
        { isPrivate: true, closedAt: "2026-10-10T00:00:00Z", stateReason: "COMPLETED", kept: false },
        { isPrivate: false, closedAt: null, stateReason: null, kept: false },
        { isPrivate: false, closedAt: "2026-10-10T00:00:00Z", stateReason: "NOT_PLANNED", kept: false },
        { isPrivate: true, closedAt: null, stateReason: null, kept: false },
        { isPrivate: true, closedAt: "2026-10-10T00:00:00Z", stateReason: "NOT_PLANNED", kept: false },
        { isPrivate: false, closedAt: null, stateReason: "NOT_PLANNED", kept: false },
        { isPrivate: true, closedAt: null, stateReason: "NOT_PLANNED", kept: false },
    ])(
        "private=$isPrivate closedAt=$closedAt stateReason=$stateReason -> kept=$kept (issue found through own PR)",
        async ({ isPrivate, closedAt, stateReason, kept }) => {
            const hit = closing(1, { repository: repo({ isPrivate }), closedAt, stateReason });
            const { service } = build([], [mergedPr(10, [hit])]);
            const result = await service.getClosedIssues("me");

            expect(result.total).toBe(kept ? 1 : 0);
        },
    );

    it("applies the same filter to assigned issues", async () => {
        const { service } = build([
            issue(1),
            issue(2, { repository: repo({ isPrivate: true }) }),
            issue(3, { stateReason: "NOT_PLANNED" }),
            issue(4, { closedAt: null }),
        ]);
        const result = await service.getClosedIssues("me");

        expect(keysOf(result)).toEqual(["o/r#1"]);
    });

    it("keeps an issue that is open in the assigned source filtered even if a PR references it", async () => {
        // PR merged to a non-default branch: the issue stays open, so it is not evidence yet.
        const { service } = build([], [mergedPr(10, [closing(1, { closedAt: null, stateReason: null })])]);
        const result = await service.getClosedIssues("me");

        expect(result.total).toBe(0);
    });
});

describe("ContributionsService.getClosedIssues ordering", () => {
    it("sorts newest first across both sources", async () => {
        const { service } = build(
            [issue(1, { closedAt: "2026-10-10T00:00:00Z" }), issue(3, { closedAt: "2026-10-14T00:00:00Z" })],
            [mergedPr(10, [closing(2, { closedAt: "2026-10-12T00:00:00Z" })])],
        );
        const result = await service.getClosedIssues("me");

        expect(result.issues.map((i) => i.number)).toEqual([3, 2, 1]);
    });

    it("keeps source order (assigned first) when closedAt is equal", async () => {
        const same = "2026-10-10T00:00:00Z";
        const { service } = build([issue(1, { closedAt: same })], [mergedPr(10, [closing(2, { closedAt: same })])]);
        const result = await service.getClosedIssues("me");

        expect(result.issues.map((i) => i.number)).toEqual([1, 2]);
    });
});

describe("ContributionsService.getClosedIssues robustness", () => {
    it("does not mutate the data returned by the client", async () => {
        const assigned = [issue(1, { closedByPullRequestsReferences: { nodes: [pr(10)] } })];
        const prs = [mergedPr(11, [closing(1)])];
        const before = structuredClone({ assigned, prs });

        await build(assigned, prs).service.getClosedIssues("me");

        expect({ assigned, prs }).toEqual(before);
    });

    it("propagates a failure of the assigned source", async () => {
        const { service, client } = build();
        client.getClosedIssuesAssignedTo.mockRejectedValueOnce(new Error("assigned failed"));

        await expect(service.getClosedIssues("me")).rejects.toThrow("assigned failed");
    });

    it("propagates a failure of the merged PR source", async () => {
        const { service, client } = build();
        client.getMergedPullRequestsBy.mockRejectedValueOnce(new Error("prs failed"));

        await expect(service.getClosedIssues("me")).rejects.toThrow("prs failed");
    });
});
