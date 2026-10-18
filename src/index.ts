import type { AppContext } from "@lib/core/context";
import { GithubApiError } from "@lib/modules/github/github.client";
import { createGithubRoutes } from "@lib/modules/github/github.routes";
import { Hono } from "hono";

const app = new Hono<AppContext>();

app.get("/health", (c) => c.json({ ok: true }));
app.route("/projects", createGithubRoutes());

app.onError((err, c) => {
    if (err instanceof GithubApiError) return c.json({ error: "upstream error" }, 502);
    return c.json({ error: "internal error" }, 500);
});

export default app;
