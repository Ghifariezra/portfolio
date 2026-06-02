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

    public getAnalytics = (c: Context<AppContext>) =>
        this.handle(c, async () => {
            const env = c.get("env");
            const service = PublicService.getInstance({ db: c.get("db"), env });

            // Gunakan App ID DanaKu sebagai default
            const appId = c.req.query("applicationId") || "9P0VXDK9ZVP0";

            // -------------------------------------------------------------
            // TRIK LIFETIME DATA: Tarik data dari 5 tahun yang lalu 
            // -------------------------------------------------------------
            const today = new Date();
            const pastDate = new Date();
            pastDate.setFullYear(today.getFullYear() - 5); // Mundur 5 tahun

            const defaultEndDate = today.toISOString().split("T")[0];
            const defaultStartDate = pastDate.toISOString().split("T")[0];

            // Jika Frontend tidak mengirimkan parameter tanggal, gunakan Lifetime
            const startDate = c.req.query("startDate") || defaultStartDate;
            const endDate = c.req.query("endDate") || defaultEndDate;

            const analyticsData = await service.getAppAnalytics(
                env,
                appId,
                startDate,
                endDate,
            );
            console.log("Analytics Data:", analyticsData); // Debug log untuk melihat data yang diterima

            return ok(c, analyticsData);
        });
}