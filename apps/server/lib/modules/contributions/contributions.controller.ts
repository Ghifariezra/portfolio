import type { AppContext } from "@lib/core/context";
import type { Context } from "hono";
import { GithubClient } from "../github/github.client";
import { ContributionsService } from "./contributions.service";

type ServiceFactory = (token: string) => ContributionsService;

const defaultFactory: ServiceFactory = (token) => new ContributionsService(new GithubClient(token));

export class ContributionsController {
    constructor(private readonly createService: ServiceFactory = defaultFactory) {}

    getClosedIssues = async (c: Context<AppContext, "/issues">) => {
        // assignee selalu dari env, bukan dari URL, supaya API ini tidak bisa dipakai sebagai proxy ke GitHub
        const { GITHUB_TOKEN, GITHUB_USERNAME } = c.var.github;
        const result = await this.createService(GITHUB_TOKEN).getClosedIssues(GITHUB_USERNAME);
        return c.json(result);
    };
}
