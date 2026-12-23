import type { AppContext } from "@lib/core/context";
import { type CacheStore, cacheResponses, WorkersCacheStore } from "@lib/middleware/cache";
import { azureConfig } from "@lib/middleware/config";
import { Hono } from "hono";
import { AzureController } from "./azure.controller";

// 200: 1 jam, data analytics Microsoft tidak berubah per menit. 404: 1 menit.
export const ANALYTICS_CACHE_TTL: Record<number, number> = { 200: 3600, 404: 60 };

export interface AzureRoutesDeps {
    controller?: AzureController;
    cacheStore?: CacheStore;
}

export function createAzureRoutes({
    controller = new AzureController(),
    cacheStore = new WorkersCacheStore(),
}: AzureRoutesDeps = {}) {
    const routes = new Hono<AppContext>();

    routes.get(
        "/:storeId/analytics",
        cacheResponses({ store: cacheStore, ttlByStatus: ANALYTICS_CACHE_TTL }),
        azureConfig,
        controller.getStoreAnalytics,
    );

    return routes;
}
