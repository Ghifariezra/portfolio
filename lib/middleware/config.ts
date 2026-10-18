import { parseAzureEnv, parseEnv } from "@lib/env";
import { createMiddleware } from "hono/factory";
import type { AppContext } from "../core/context";

export const config = createMiddleware<AppContext>(async (c, next) => {
    c.set("config", parseEnv(c.env));
    await next();
});

export const azureConfig = createMiddleware<AppContext>(async (c, next) => {
    c.set("azure", parseAzureEnv(c.env));
    await next();
});
