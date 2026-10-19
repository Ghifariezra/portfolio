import type { AppContext } from "@lib/core/context";
import { type CacheStore, cacheResponses, WorkersCacheStore } from "@lib/middleware/cache";
import { githubConfig } from "@lib/middleware/config";
import { Hono } from "hono";
import { GithubController } from "./github.controller";

// 200: 10 menit, hemat limit GitHub. 404: 1 menit, supaya nama ngawur tidak terus menembak GitHub.
export const PROJECT_CACHE_TTL: Record<number, number> = { 200: 600, 404: 60 };

export interface GithubRoutesDeps {
    controller?: GithubController;
    cacheStore?: CacheStore;
}

export function createGithubRoutes({
    controller = new GithubController(),
    cacheStore = new WorkersCacheStore(),
}: GithubRoutesDeps = {}) {
    const routes = new Hono<AppContext>();

    routes.get(
        "/:repo",
        cacheResponses({ store: cacheStore, ttlByStatus: PROJECT_CACHE_TTL }),
        githubConfig,
        controller.getProject,
    );

    return routes;
}
