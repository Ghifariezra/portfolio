import type { AppContext } from "@lib/core/context";
import { BaseController } from "@lib/core/controller";
import { badRequest, noContent, ok } from "@lib/core/response";
import {
	AssignCollaboratorsSchema,
	AssignTagsSchema,
	UpsertProjectSchema,
} from "@lib/shared/schemas";
import { compressContent, decompressContent } from "@lib/utils/compress";
import {
	UUIDParamSchema,
	validateBody,
	validateParams,
} from "@lib/utils/validate";
import type { Context } from "hono";
import { ProjectService } from "./project.service";

export class ProjectController extends BaseController {
	public uploadImage = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			// Hono memiliki parseBody bawaan untuk menangani multipart/form-data
			const body = await c.req.parseBody();
			const file = body["image"] as File;

			if (!file || !(file instanceof File)) {
				return badRequest(c, "No image file provided in the request.");
			}

			const service = ProjectService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});

			const imageUrl = await service.uploadImage(file);

			// Kembalikan URL gambar ke frontend
			return ok(c, { url: imageUrl });
		});

	public removeImage = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await c.req.json();

			if (!body.url) {
				return badRequest(c, "Image URL is required");
			}

			const service = ProjectService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});

			await service.deleteImage(body.url);

			return noContent(c);
		});

	public getProjects = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const service = ProjectService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const projects = await service.getProjects();

			const decompressedProjects = projects.map((p) => ({
				...p,
				content: decompressContent(p.content),
			}));

			return ok(c, decompressedProjects);
		});

	public getProjectById = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const params = validateParams(c, UUIDParamSchema);
			if (!params.ok) return params.response;

			const service = ProjectService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const project = await service.getProjectById(params.data.id);

			// Clone object agar aman dimodifikasi
			const safeProject = { ...project };

			if (safeProject.content) {
				safeProject.content = decompressContent(safeProject.content) as
					| string
					| null;
			}

			return ok(c, safeProject);
		});

	/**
	 * Create or Update a project
	 */
	public upsertProject = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, UpsertProjectSchema);
			if (!body.ok) return body.response;

			// Clone body data agar tidak memodifikasi input mentah
			const payload = { ...body.data };

			if (payload.content) {
				payload.content = compressContent(payload.content);
			}

			const service = ProjectService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});

			// Lempar payload yang sudah dicompress
			const project = await service.upsertProject(payload);

			// Clone hasil dari Supabase sebelum memanipulasi
			const safeProject = { ...project };

			if (safeProject.content) {
				safeProject.content = decompressContent(safeProject.content) as
					| string
					| null;
			}

			return ok(c, safeProject);
		});

	public deleteProject = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const params = validateParams(c, UUIDParamSchema);
			if (!params.ok) return params.response;

			const service = ProjectService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			await service.deleteProject(params.data.id);
			return noContent(c);
		});

	public assignTags = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, AssignTagsSchema);
			if (!body.ok) return body.response;

			const service = ProjectService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			// AssignTagsSchema ensures resource_id and tag_ids exist
			await service.assignTags(body.data.resource_id, body.data.tag_ids);
			return noContent(c);
		});

	public assignCollaborators = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, AssignCollaboratorsSchema);
			if (!body.ok) return body.response;

			const service = ProjectService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			await service.assignCollaborators(
				body.data.project_id,
				body.data.collaborator_ids,
			);
			return noContent(c);
		});
}
