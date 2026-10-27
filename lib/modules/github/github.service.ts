import type { PublicDoc, PublicDocs } from "../../dto/docs.dto";
import type {
    PublicRepo,
    RawContributor,
    RawRepo,
    RawTreeEntry,
    RepoContributor,
    RepoLanguage,
} from "../../dto/github.dto";
import type { PublicPostman } from "../../dto/postman.dto";
import type { GithubClient } from "./github.client";
import { parseCollection } from "./postman.parser";

const POSTMAN_FILE = /\.postman_collection\.json$/i;
// Batas ukuran supaya file raksasa tidak membebani Worker.
const MAX_POSTMAN_BYTES = 2 * 1024 * 1024;

// Hanya folder docs/ di root repo; sama dengan yang dideteksi client dari README.
const DOCS_FILE = /^docs\/.+\.md$/i;
// Satu file = satu subrequest ke GitHub, jadi jumlah dan ukurannya dibatasi.
const MAX_DOC_FILES = 20;
const MAX_DOC_BYTES = 256 * 1024;
const MAX_DOCS_TOTAL_BYTES = 1024 * 1024;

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

    /** Postman collection pertama (path paling dangkal) di repo public, sudah di-parse. null kalau tidak ada. */
    async getPostmanCollection(owner: string, repo: string): Promise<PublicPostman | null> {
        const raw = await this.client.getRepo(owner, repo);
        if (!raw || !GithubService.isPublic(raw)) return null;

        const tree = await this.client.getTree(owner, repo, raw.default_branch);
        const file = tree?.tree
            .filter((n) => n.type === "blob" && POSTMAN_FILE.test(n.path) && (n.size ?? 0) <= MAX_POSTMAN_BYTES)
            .sort((a, b) => a.path.split("/").length - b.path.split("/").length)[0];
        if (!file) return null;

        const content = await this.client.getFileText(owner, repo, file.path, raw.default_branch);
        if (content === null) return null;

        let json: unknown;
        try {
            json = JSON.parse(content);
        } catch {
            return null; // bukan JSON valid
        }

        const collection = parseCollection(json);
        if (!collection) return null;

        const encodedPath = file.path.split("/").map(encodeURIComponent).join("/");
        return {
            path: file.path,
            blobUrl: `${raw.html_url}/blob/${raw.default_branch}/${encodedPath}`,
            collection,
        };
    }

    /** Semua docs/**\/*.md di repo public beserta isinya, urut alfabetis. null kalau repo tidak punya docs. */
    async getDocs(owner: string, repo: string): Promise<PublicDocs | null> {
        const raw = await this.client.getRepo(owner, repo);
        if (!raw || !GithubService.isPublic(raw)) return null;

        const tree = await this.client.getTree(owner, repo, raw.default_branch);
        if (!tree) return null;

        const entries = GithubService.pickDocs(tree.tree);
        if (entries.length === 0) return null;

        const results = await Promise.all(
            entries.map(async (entry): Promise<PublicDoc | null> => {
                const content = await this.client.getFileText(owner, repo, entry.path, raw.default_branch);
                if (content === null) return null;

                const encodedPath = entry.path.split("/").map(encodeURIComponent).join("/");
                return {
                    path: entry.path,
                    blobUrl: `${raw.html_url}/blob/${raw.default_branch}/${encodedPath}`,
                    content,
                };
            }),
        );

        const files = results.filter((f): f is PublicDoc => f !== null);
        return files.length > 0 ? { files } : null;
    }

    /** Pilih file docs yang akan diambil, urut alfabetis, dibatasi jumlah dan total ukuran dari metadata tree. */
    private static pickDocs(entries: RawTreeEntry[]): RawTreeEntry[] {
        const candidates = entries
            .filter((n) => n.type === "blob" && DOCS_FILE.test(n.path) && (n.size ?? 0) <= MAX_DOC_BYTES)
            .sort((a, b) => a.path.localeCompare(b.path))
            .slice(0, MAX_DOC_FILES);

        const picked: RawTreeEntry[] = [];
        let total = 0;
        for (const entry of candidates) {
            total += entry.size ?? 0;
            if (total > MAX_DOCS_TOTAL_BYTES) break;
            picked.push(entry);
        }
        return picked;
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
