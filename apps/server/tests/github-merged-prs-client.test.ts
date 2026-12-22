import type { FetchFn } from "@lib/core/fetch";
import { GithubApiError, GithubClient } from "@lib/modules/github/github.client";
import { describe, expect, it, vi } from "vitest";

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const prNode = (over: Record<string, unknown> = {}) => ({
    number: 339,
    title: "test(e2e): cover the Brand DNA AI key panel",
    url: "https://github.com/yakew7/DesignHub/pull/339",
    state: "MERGED",
    merged: true,
    mergedAt: "2026-10-21T08:00:00Z",
    author: { login: "Ghifariezra" },
    closingIssuesReferences: { nodes: [] },
    ...over,
});

function build(respond: () => Response | Promise<Response>, token: string | null = "test-token") {
    const fetchFn = vi.fn<FetchFn>(async () => respond());
    return { fetchFn, client: new GithubClient(token ?? undefined, fetchFn) };
}

const bodyOf = (fetchFn: ReturnType<typeof build>["fetchFn"]) => JSON.parse(String(fetchFn.mock.calls[0][1]?.body));

describe("GithubClient.getMergedPullRequestsBy request", () => {
    it("posts one authenticated GraphQL request with the PR search query", async () => {
        const { client, fetchFn } = build(() => json({ data: { search: { nodes: [] } } }));
        await client.getMergedPullRequestsBy("Ghifariezra");

        const [url, init] = fetchFn.mock.calls[0];
        expect(fetchFn).toHaveBeenCalledTimes(1);
        expect(String(url)).toBe("https://api.github.com/graphql");
        expect(init?.method).toBe("POST");
        expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer test-token");
        expect(bodyOf(fetchFn).variables).toEqual({
            q: "author:Ghifariezra is:pr is:merged is:public -user:Ghifariezra",
            first: 100,
        });
    });

    it("asks GraphQL for the PRs closing issues, not only the PR itself", async () => {
        const { client, fetchFn } = build(() => json({ data: { search: { nodes: [] } } }));
        await client.getMergedPullRequestsBy("me");

        expect(bodyOf(fetchFn).query).toContain("closingIssuesReferences");
    });
});

describe("GithubClient.getMergedPullRequestsBy response (EP: valid / invalid nodes)", () => {
    it("returns pull request nodes as they are", async () => {
        const { client } = build(() => json({ data: { search: { nodes: [prNode()] } } }));
        const result = await client.getMergedPullRequestsBy("me");

        expect(result).toHaveLength(1);
        expect(result[0]).toMatchObject({ number: 339, merged: true });
    });

    it("returns an empty list when nothing matches", async () => {
        const { client } = build(() => json({ data: { search: { nodes: [] } } }));

        expect(await client.getMergedPullRequestsBy("me")).toEqual([]);
    });

    it.each([
        { name: "null", node: null },
        { name: "empty object (non PR node)", node: {} },
        { name: "issue-shaped node without closingIssuesReferences", node: { number: 1, title: "an issue" } },
        {
            name: "node whose closingIssuesReferences.nodes is not an array",
            node: prNode({ closingIssuesReferences: { nodes: null } }),
        },
        { name: "node with a non numeric number", node: prNode({ number: "339" }) },
    ])("drops $name", async ({ node }) => {
        const { client } = build(() => json({ data: { search: { nodes: [node, prNode({ number: 1 })] } } }));
        const result = await client.getMergedPullRequestsBy("me");

        expect(result.map((p) => p.number)).toEqual([1]);
    });
});

describe("GithubClient.getMergedPullRequestsBy errors (decision table: token x HTTP status x GraphQL errors)", () => {
    it("throws 401 without calling GitHub when there is no token", async () => {
        const { client, fetchFn } = build(() => json({}), null);

        await expect(client.getMergedPullRequestsBy("me")).rejects.toMatchObject({ status: 401 });
        expect(fetchFn).not.toHaveBeenCalled();
    });

    it.each([401, 403, 429, 500, 503])("throws GithubApiError with status %i on an HTTP failure", async (status) => {
        const { client } = build(() => new Response(null, { status }));

        await expect(client.getMergedPullRequestsBy("me")).rejects.toMatchObject({
            name: "GithubApiError",
            status,
        });
    });

    it("throws 502 with the GraphQL message when a 200 response carries errors", async () => {
        const { client } = build(() => json({ errors: [{ message: "boom" }, { message: "bang" }] }));
        const call = client.getMergedPullRequestsBy("me");

        await expect(call).rejects.toBeInstanceOf(GithubApiError);
        await expect(call).rejects.toMatchObject({ status: 502, message: "GitHub GraphQL error: boom; bang" });
    });

    it("throws 502 when a 200 response has neither data nor errors", async () => {
        const { client } = build(() => json({}));

        await expect(client.getMergedPullRequestsBy("me")).rejects.toMatchObject({
            status: 502,
            message: "GitHub GraphQL error: empty response",
        });
    });
});
