import { parseAzureEnv, parseGithubEnv } from "@lib/env";
import { createMiddleware } from "hono/factory";
import type { AppContext } from "../core/context";

export const githubConfig = createMiddleware<AppContext>(async (c, next) => {
    c.set("github", parseGithubEnv(c.env));
    await next();
});

export const azureConfig = createMiddleware<AppContext>(async (c, next) => {
    c.set("azure", parseAzureEnv(c.env));
    await next();
});
