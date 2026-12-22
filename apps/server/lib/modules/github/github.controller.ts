import type { AppContext } from "@lib/core/context";
import type { Context } from "hono";
import { GithubClient } from "./github.client";
import { GithubService } from "./github.service";

const REPO_NAME = /^(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/;

export function isValidRepoName(name: string): boolean {
    return REPO_NAME.test(name);
}

type ServiceFactory = (token: string) => GithubService;

const defaultFactory: ServiceFactory = (token) => new GithubService(new GithubClient(token));

export class GithubController {
    constructor(private readonly createService: ServiceFactory = defaultFactory) {}

    getProject = async (c: Context<AppContext, "/:repo">) => {
        const repo = c.req.param("repo");
        if (!isValidRepoName(repo)) {
            return c.json({ error: "invalid repo name" }, 400);
        }

        // owner selalu dari env, bukan dari URL, supaya API ini
        // tidak bisa dipakai orang lain sebagai proxy ke GitHub
        const { GITHUB_TOKEN, GITHUB_USERNAME } = c.var.github;
        const result = await this.createService(GITHUB_TOKEN).getPublicRepo(GITHUB_USERNAME, repo);

        return result ? c.json(result) : c.json({ error: "not found" }, 404);
    };

    getPostman = async (c: Context<AppContext, "/:repo/postman">) => {
        const repo = c.req.param("repo");
        if (!isValidRepoName(repo)) {
            return c.json({ error: "invalid repo name" }, 400);
        }

        // owner dari env, sama seperti getProject.
        const { GITHUB_TOKEN, GITHUB_USERNAME } = c.var.github;
        const result = await this.createService(GITHUB_TOKEN).getPostmanCollection(GITHUB_USERNAME, repo);

        return result ? c.json(result) : c.json({ error: "not found" }, 404);
    };

    getDocs = async (c: Context<AppContext, "/:repo/docs">) => {
        const repo = c.req.param("repo");
        if (!isValidRepoName(repo)) {
            return c.json({ error: "invalid repo name" }, 400);
        }

        // owner dari env, sama seperti getProject.
        const { GITHUB_TOKEN, GITHUB_USERNAME } = c.var.github;
        const result = await this.createService(GITHUB_TOKEN).getDocs(GITHUB_USERNAME, repo);

        return result ? c.json(result) : c.json({ error: "not found" }, 404);
    };
}
