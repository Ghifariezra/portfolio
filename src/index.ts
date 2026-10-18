import type { AppContext } from "@lib/core/context";
import { config } from "@lib/middleware/config";
import {
	GithubApiError,
	GithubClient,
} from "@lib/modules/github/github.client";
import { GithubService } from "@lib/modules/github/github.service";
import { Hono } from "hono";

const app = new Hono<AppContext>();

app.get("/health", (c) => c.json({ ok: true }));

app.use("/projects/*", config);

app.get("/projects/:repo", async (c) => {
	const repo = c.req.param("repo");
	if (!/^[A-Za-z0-9._-]{1,100}$/.test(repo)) {
		return c.json({ error: "invalid repo name" }, 400);
	}

	const { GITHUB_TOKEN, GITHUB_USERNAME } = c.var.config;
	const service = new GithubService(new GithubClient(GITHUB_TOKEN));
	const result = await service.getPublicRepo(GITHUB_USERNAME, repo);

	return result ? c.json(result) : c.json({ error: "not found" }, 404);
});

app.onError((err, c) => {
	if (err instanceof GithubApiError)
		return c.json({ error: "upstream error" }, 502);
	return c.json({ error: "internal error" }, 500);
});

export default app;
