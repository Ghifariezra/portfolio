import type { AppContext } from "@lib/core/context";
import { BaseController } from "@lib/core/controller";
import { badRequest, ok } from "@lib/core/response";
import { ServiceError } from "@lib/core/service";
import { decompressContent } from "@lib/utils/compress";
import type { Context } from "hono";
import { GithubService } from "../github/github.service";
import { PublicService } from "./public.service";

export class PublicController extends BaseController {
	// --- HOME ---
	public getHome = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const service = PublicService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const content = await service.getHomeContent();
			return ok(c, content);
		});

	// --- APPS WITH ANALYTICS (PENGGANTI ROUTE ANALYTICS) ---
	public getApps = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const env = c.get("env");
			const service = PublicService.getInstance({
				db: c.get("db"),
				env,
			});

			// Tarik data APPS langsung dijahit dengan Analytics-nya
			const apps = await service.getAppsWithAnalytics(env);

			return ok(c, apps);
		});

	// --- PROJECTS ---
	public getProjects = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const service = PublicService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const projects = await service.getPublishedProjects();
			return ok(c, projects);
		});

	public getProjectBySlug = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const slug = c.req.param("slug");
			if (!slug) return badRequest(c, "Slug is required");

			const service = PublicService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const project = await service.getProjectBySlug(slug);

			// Decompress content untuk halaman detail
			const safeProject = { ...project };
			if (safeProject.content) {
				safeProject.content = decompressContent(safeProject.content) as
					| string
					| null;
			}

			return ok(c, safeProject);
		});

	// --- NOTES (BLOGS) ---
	public getNotes = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const service = PublicService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const blogs = await service.getPublishedBlogs();
			return ok(c, blogs);
		});

	public getNoteBySlug = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const slug = c.req.param("slug");
			if (!slug) return badRequest(c, "Slug is required");

			const service = PublicService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const blog = await service.getBlogBySlug(slug);

			// Decompress content untuk halaman detail
			const safeBlog = { ...blog };
			if (safeBlog.content) {
				safeBlog.content = decompressContent(safeBlog.content) as string | null;
			}

			return ok(c, safeBlog);
		});

	private github(c: Context<AppContext>) {
		return GithubService.getInstance({ db: c.get("db"), env: c.get("env") });
	}

	// --- GITHUB ---
	public getGithubContributions = (c: Context<AppContext>) =>
		this.handle(c, async () => ok(c, await this.github(c).getContributions()));

	public getGithubActivity = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const limit = Math.min(
				100,
				Math.max(1, Number(c.req.query("limit")) || 10),
			);
			return ok(c, await this.github(c).getRecentActivity(limit));
		});

	public getGithubProfile = (c: Context<AppContext>) =>
		this.handle(c, async () => ok(c, await this.github(c).getProfile()));

	protected override handleError(
		c: Context<AppContext>,
		err: unknown,
	): Response {
		if (err instanceof ServiceError && err.code === "UPSTREAM") {
			console.error("[GithubUpstream]", err.message);
			return c.json(
				{ success: false, error: "GitHub is unavailable" },
				502,
			) as Response;
		}
		return super.handleError(c, err);
	}
}
