import type { AppContext } from "@lib/core/context";
import { type CacheStore, cacheResponses, WorkersCacheStore } from "@lib/middleware/cache";
import { githubConfig } from "@lib/middleware/config";
import { Hono } from "hono";
import { ContributionsController } from "./contributions.controller";

// 200: 30 menit. Issue closed jarang berubah, dan endpoint ini memakai kuota GraphQL GitHub.
// Daftar kosong tetap 200, jadi tidak ada TTL untuk 404; kegagalan upstream (502) tidak di-cache.
export const ISSUES_CACHE_TTL: Record<number, number> = { 200: 1800 };

export interface ContributionsRoutesDeps {
    controller?: ContributionsController;
    cacheStore?: CacheStore;
}

export function createContributionsRoutes({
    controller = new ContributionsController(),
    cacheStore = new WorkersCacheStore(),
}: ContributionsRoutesDeps = {}) {
    const routes = new Hono<AppContext>();

    routes.get(
        "/issues",
        cacheResponses({ store: cacheStore, ttlByStatus: ISSUES_CACHE_TTL }),
        githubConfig,
        controller.getClosedIssues,
    );

    return routes;
}
