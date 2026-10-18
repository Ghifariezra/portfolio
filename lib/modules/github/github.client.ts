import type { FetchFn } from "@lib/core/fetch";
import { Fetch } from "@lib/core/fetch";
import type { RawContributor, RawRepo } from "@lib/dto/github.dto";

const API = "https://api.github.com";
const JSON_ACCEPT = "application/vnd.github+json";
const RAW_ACCEPT = "application/vnd.github.raw+json";

export class GithubApiError extends Error {
    constructor(
        readonly status: number,
        message: string,
    ) {
        super(message);
        this.name = "GithubApiError";
    }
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

    private repoPath(owner: string, repo: string): string {
        return `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    }

    private call(path: string, accept = JSON_ACCEPT): Promise<Response> {
        return this.get(`${API}${path}`, {
            Accept: accept,
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "portfolio-api",
            ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
        });
    }

    private assertOk(res: Response): void {
        if (!res.ok) throw new GithubApiError(res.status, `GitHub API error ${res.status}`);
    }
}
