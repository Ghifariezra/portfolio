import type { AppContext } from "@lib/core/context";
import { config } from "@lib/middleware/config";
import { Hono } from "hono";
import { GithubController } from "./github.controller";

export function createGithubRoutes(controller = new GithubController()) {
    const routes = new Hono<AppContext>();

    routes.use(config);
    routes.get("/:repo", controller.getProject);

    return routes;
}
