import type { FetchFn } from "@lib/core/fetch";
import { Fetch } from "@lib/core/fetch";
import type {
    RawClosedIssue,
    RawContributor,
    RawGraphqlResponse,
    RawIssueSearch,
    RawMergedPr,
    RawPrSearch,
    RawRepo,
    RawTree,
} from "@lib/dto/github.dto";

const API = "https://api.github.com";
const JSON_ACCEPT = "application/vnd.github+json";
const RAW_ACCEPT = "application/vnd.github.raw+json";

// Field issue dan PR dipakai dua query di bawah, jadi dipisah supaya tidak bisa saling menyimpang.
const ISSUE_FIELDS = `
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
        }`;

const PR_FIELDS = `
        number
        title
        url
        state
        merged
        mergedAt
        author { login }`;

// Issue closed milik orang lain yang di-assign ke kita, beserta repo dan PR penutupnya, dalam satu request.
const CLOSED_ISSUES_QUERY = `
query ($q: String!, $first: Int!) {
  search(query: $q, type: ISSUE, first: $first) {
    nodes {
      ... on Issue {${ISSUE_FIELDS}
        closedByPullRequestsReferences(first: 5) {
          nodes {${PR_FIELDS}
          }
        }
      }
    }
  }
}`;

// PR merged milik kita di repo orang lain, beserta issue yang ditutupnya. Dipakai untuk issue yang tidak di-assign ke kita.
const MERGED_PRS_QUERY = `
query ($q: String!, $first: Int!) {
  search(query: $q, type: ISSUE, first: $first) {
    nodes {
      ... on PullRequest {${PR_FIELDS}
        closingIssuesReferences(first: 5) {
          nodes {${ISSUE_FIELDS}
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

// Harus punya `closingIssuesReferences`; node Issue (atau `{}`) yang nyasar ikut disaring.
function isMergedPrNode(node: RawPrSearch["search"]["nodes"][number]): node is RawMergedPr {
    if (node === null) return false;
    const pr = node as Partial<RawMergedPr>;
    return typeof pr.number === "number" && Array.isArray(pr.closingIssuesReferences?.nodes);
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

    /** Seluruh file di repo (rekursif) pada branch/ref tertentu. */
    async getTree(owner: string, repo: string, ref: string): Promise<RawTree | null> {
        const res = await this.call(`${this.repoPath(owner, repo)}/git/trees/${encodeURIComponent(ref)}?recursive=1`);
        if (res.status === 404 || res.status === 409) return null; // 409: repo kosong
        this.assertOk(res);
        return this.json<RawTree>(res);
    }

    /** Isi file sebagai teks. Path dikodekan per segmen supaya spasi dan karakter khusus aman. */
    async getFileText(owner: string, repo: string, path: string, ref: string): Promise<string | null> {
        const encoded = path.split("/").map(encodeURIComponent).join("/");
        const res = await this.call(
            `${this.repoPath(owner, repo)}/contents/${encoded}?ref=${encodeURIComponent(ref)}`,
            RAW_ACCEPT,
        );
        if (res.status === 404) return null;
        this.assertOk(res);
        return res.text();
    }

    /** Issue closed di repo orang lain yang di-assign ke `login`. GraphQL selalu butuh token. */
    async getClosedIssuesAssignedTo(login: string): Promise<RawClosedIssue[]> {
        const q = `assignee:${login} is:issue is:closed is:public -user:${login}`;
        const data = await this.searchGraphql<RawIssueSearch>(CLOSED_ISSUES_QUERY, q);
        return data.search.nodes.filter(isIssueNode);
    }

    /** PR merged milik `login` di repo orang lain, beserta issue yang ia tutup. Tidak butuh assignee. */
    async getMergedPullRequestsBy(login: string): Promise<RawMergedPr[]> {
        const q = `author:${login} is:pr is:merged is:public -user:${login}`;
        const data = await this.searchGraphql<RawPrSearch>(MERGED_PRS_QUERY, q);
        return data.search.nodes.filter(isMergedPrNode);
    }

    private async searchGraphql<T>(query: string, q: string): Promise<T> {
        if (!this.token) throw new GithubApiError(401, "GitHub GraphQL API requires a token");

        const res = await this.post(
            `${API}/graphql`,
            { query, variables: { q, first: MAX_ISSUES } },
            this.headers(JSON_ACCEPT),
        );
        this.assertOk(res);

        // GraphQL membalas 200 walau query gagal; kegagalan ada di field `errors`.
        const body = await this.json<RawGraphqlResponse<T>>(res);
        if (body.errors?.length || !body.data) {
            const reason = body.errors?.map((e) => e.message).join("; ") ?? "empty response";
            throw new GithubApiError(502, `GitHub GraphQL error: ${reason}`);
        }
        return body.data;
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
