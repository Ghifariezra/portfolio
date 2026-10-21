import type { FetchFn } from "@lib/core/fetch";
import { Fetch } from "@lib/core/fetch";
import type { RawClosedIssue, RawContributor, RawGraphqlResponse, RawIssueSearch, RawRepo } from "@lib/dto/github.dto";

const API = "https://api.github.com";
const JSON_ACCEPT = "application/vnd.github+json";
const RAW_ACCEPT = "application/vnd.github.raw+json";

// Issue closed milik orang lain yang di-assign ke kita, beserta repo dan PR penutupnya, dalam satu request.
const CLOSED_ISSUES_QUERY = `
query ($q: String!, $first: Int!) {
  search(query: $q, type: ISSUE, first: $first) {
    nodes {
      ... on Issue {
        number
        title
        url
        closedAt
        stateReason
        author { login }
        labels(first: 20) { nodes { name } }
        repository {
          nameWithOwner
          url
          description
          isPrivate
          stargazerCount
          primaryLanguage { name }
        }
        closedByPullRequestsReferences(first: 5) {
          nodes {
            number
            title
            url
            state
            merged
            mergedAt
            author { login }
          }
        }
      }
    }
  }
}`;

const MAX_ISSUES = 100;

export class GithubApiError extends Error {
    constructor(
        readonly status: number,
        message: string,
    ) {
        super(message);
        this.name = "GithubApiError";
    }
}

function isIssueNode(node: RawIssueSearch["search"]["nodes"][number]): node is RawClosedIssue {
    return node !== null && typeof (node as RawClosedIssue).number === "number";
}

export class GithubClient extends Fetch {
    constructor(
        private readonly token?: string,
        fetchFn?: FetchFn,
    ) {
        super(fetchFn);
    }

    async getRepo(owner: string, repo: string): Promise<RawRepo | null> {
        const res = await this.call(this.repoPath(owner, repo));
        if (res.status === 404) return null;
        this.assertOk(res);
        return this.json<RawRepo>(res);
    }

    async getReadme(owner: string, repo: string): Promise<string | null> {
        const res = await this.call(`${this.repoPath(owner, repo)}/readme`, RAW_ACCEPT);
        if (res.status === 404) return null;
        this.assertOk(res);
        return res.text();
    }

    async getLanguages(owner: string, repo: string): Promise<Record<string, number>> {
        const res = await this.call(`${this.repoPath(owner, repo)}/languages`);
        this.assertOk(res);
        return this.json<Record<string, number>>(res);
    }

    async getContributors(owner: string, repo: string): Promise<RawContributor[]> {
        const res = await this.call(`${this.repoPath(owner, repo)}/contributors?per_page=100`);
        if (res.status === 204) return []; // repo kosong
        this.assertOk(res);
        return this.json<RawContributor[]>(res);
    }

    /** Issue closed di repo orang lain yang di-assign ke `login`. GraphQL selalu butuh token. */
    async getClosedIssuesAssignedTo(login: string): Promise<RawClosedIssue[]> {
        if (!this.token) throw new GithubApiError(401, "GitHub GraphQL API requires a token");

        const q = `assignee:${login} is:issue is:closed is:public -user:${login}`;
        const res = await this.post(
            `${API}/graphql`,
            { query: CLOSED_ISSUES_QUERY, variables: { q, first: MAX_ISSUES } },
            this.headers(JSON_ACCEPT),
        );
        this.assertOk(res);

        // GraphQL membalas 200 walau query gagal; kegagalan ada di field `errors`.
        const body = await this.json<RawGraphqlResponse<RawIssueSearch>>(res);
        if (body.errors?.length || !body.data) {
            const reason = body.errors?.map((e) => e.message).join("; ") ?? "empty response";
            throw new GithubApiError(502, `GitHub GraphQL error: ${reason}`);
        }
        return body.data.search.nodes.filter(isIssueNode);
    }

    private repoPath(owner: string, repo: string): string {
        return `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    }

    private call(path: string, accept = JSON_ACCEPT): Promise<Response> {
        return this.get(`${API}${path}`, this.headers(accept));
    }

    private headers(accept: string): Record<string, string> {
        return {
            Accept: accept,
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "portfolio-api",
            ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
        };
    }

    private assertOk(res: Response): void {
        if (!res.ok) throw new GithubApiError(res.status, `GitHub API error ${res.status}`);
    }
}
