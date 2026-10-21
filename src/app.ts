import type { AppContext } from "@lib/core/context";
import { corsMiddleware } from "@lib/http/cors";
import { errorHandler } from "@lib/http/error-handler";
import type { CacheStore } from "@lib/middleware/cache";
import { createAzureRoutes } from "@lib/modules/azure/azure.routes";
import { createContributionsRoutes } from "@lib/modules/contributions/contributions.routes";
import { createGithubRoutes } from "@lib/modules/github/github.routes";
import { createPortfolioRoutes } from "@lib/modules/portfolio/portfolio.routes";
import { Hono } from "hono";

export interface AppDeps {
    cacheStore?: CacheStore;
}

export function createApp({ cacheStore }: AppDeps = {}) {
    const app = new Hono<AppContext>();

    app.use("*", corsMiddleware);

    app.get("/health", (c) => c.json({ ok: true }));
    app.route("/api/v1", createPortfolioRoutes());
    app.route("/projects", createGithubRoutes({ cacheStore }));
    app.route("/contributions", createContributionsRoutes({ cacheStore }));
    app.route("/azure/apps", createAzureRoutes({ cacheStore }));

    app.onError(errorHandler);

    return app;
}
