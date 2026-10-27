import type { AppContext } from "@lib/core/context";
import { type CacheStore, cacheResponses, WorkersCacheStore } from "@lib/middleware/cache";
import { githubConfig } from "@lib/middleware/config";
import { Hono } from "hono";
import { GithubController } from "./github.controller";

// 200: 10 menit, hemat limit GitHub. 404: 1 menit, supaya nama ngawur tidak terus menembak GitHub.
export const PROJECT_CACHE_TTL: Record<number, number> = { 200: 600, 404: 60 };

// Repo tanpa collection itu normal (404 sering terjadi), jadi 404 di-cache lebih lama.
export const POSTMAN_CACHE_TTL: Record<number, number> = { 200: 600, 404: 300 };

// Repo tanpa folder docs juga normal, jadi 404 di-cache selama 5 menit. Satu request docs = sampai 22 subrequest GitHub.
export const DOCS_CACHE_TTL: Record<number, number> = { 200: 600, 404: 300 };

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

    routes.get(
        "/:repo/postman",
        cacheResponses({ store: cacheStore, ttlByStatus: POSTMAN_CACHE_TTL }),
        githubConfig,
        controller.getPostman,
    );

    routes.get(
        "/:repo/docs",
        cacheResponses({ store: cacheStore, ttlByStatus: DOCS_CACHE_TTL }),
        githubConfig,
        controller.getDocs,
    );

    return routes;
}
