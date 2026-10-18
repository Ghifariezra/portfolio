import type { AppContext } from "@lib/core/context";
import type { CacheStore } from "@lib/middleware/cache";
import { AzureApiError } from "@lib/modules/azure/azure.client";
import { createAzureRoutes } from "@lib/modules/azure/azure.routes";
import { GithubApiError } from "@lib/modules/github/github.client";
import { createGithubRoutes } from "@lib/modules/github/github.routes";
import { Hono } from "hono";

export interface AppDeps {
    cacheStore?: CacheStore;
}

export function createApp({ cacheStore }: AppDeps = {}) {
    const app = new Hono<AppContext>();

    app.get("/health", (c) => c.json({ ok: true }));
    app.route("/projects", createGithubRoutes({ cacheStore }));
    app.route("/azure/apps", createAzureRoutes({ cacheStore }));

    app.onError((err, c) => {
        if (err instanceof GithubApiError || err instanceof AzureApiError)
            return c.json({ error: "upstream error" }, 502);
        return c.json({ error: "internal error" }, 500);
    });

    return app;
}
