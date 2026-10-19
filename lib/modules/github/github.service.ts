import type { PublicRepo, RawContributor, RawRepo, RepoContributor, RepoLanguage } from "../../dto/github.dto";
import type { GithubClient } from "./github.client";

export class GithubService {
    constructor(private readonly client: GithubClient) {}

    async getPublicRepo(owner: string, repo: string): Promise<PublicRepo | null> {
        const raw = await this.client.getRepo(owner, repo);
        if (!raw || !GithubService.isPublic(raw)) return null;

        const [readme, languages, contributors] = await Promise.all([
            this.client.getReadme(owner, repo),
            this.client.getLanguages(owner, repo),
            this.client.getContributors(owner, repo),
        ]);

        return {
            name: raw.name,
            url: raw.html_url,
            about: raw.description,
            homepage: raw.homepage,
            topics: raw.topics ?? [],
            license: raw.license?.spdx_id ?? null,
            stars: raw.stargazers_count,
            forks: raw.forks_count,
            archived: raw.archived,
            isFork: raw.fork,
            defaultBranch: raw.default_branch,
            pushedAt: raw.pushed_at,
            languages: GithubService.toLanguages(languages),
            contributors: contributors.map(GithubService.toContributor),
            readme,
        };
    }

    private static isPublic(r: RawRepo): boolean {
        return !r.private && r.visibility === "public";
    }

    private static toLanguages(bytes: Record<string, number>): RepoLanguage[] {
        const total = Object.values(bytes).reduce((a, b) => a + b, 0);
        return Object.entries(bytes)
            .map(([name, b]) => ({
                name,
                percent: total ? Math.round((b / total) * 1000) / 10 : 0,
            }))
            .sort((a, b) => b.percent - a.percent);
    }

    private static toContributor(c: RawContributor): RepoContributor {
        return {
            login: c.login,
            avatarUrl: c.avatar_url,
            url: c.html_url,
            contributions: c.contributions,
        };
    }
}
