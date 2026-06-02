import type { AppContext } from "@lib/core/context";
import { BaseController } from "@lib/core/controller";
import { badRequest, ok } from "@lib/core/response";
import { decompressContent } from "@lib/utils/compress";
import type { Context } from "hono";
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
}