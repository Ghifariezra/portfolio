import { BaseService, type ServiceContext } from "@lib/core/service";
import type { UpsertProjectSchema } from "@lib/shared/schemas";
import type { ProjectObject } from "@lib/shared/types";
import type { z } from "zod";

type UpsertProjectPayload = z.infer<typeof UpsertProjectSchema>;

export class ProjectService extends BaseService {
	private static instance: ProjectService;

	private constructor(ctx: ServiceContext) {
		super(ctx);
	}

	public static getInstance(ctx: ServiceContext): ProjectService {
		if (!ProjectService.instance) {
			ProjectService.instance = new ProjectService(ctx);
		}
		return ProjectService.instance;
	}

	/**
	 * Upsert a project (Create or Update)
	 */
	public async upsertProject(
		payload: UpsertProjectPayload,
	): Promise<ProjectObject> {
		const { data, error } = await this.db.rpc("upsert_project", {
			p_id: payload.id ?? null,
			p_user_id: payload.user_id,
			p_title: payload.title,
			p_slug: payload.slug,
			p_category_id: payload.category_id ?? null,
			p_description: payload.description ?? null,
			p_content: payload.content ?? null,
			p_image: payload.image ?? null,
			p_status: payload.status,
			p_progress: payload.progress,
			p_embed_url: payload.embed_url ?? null,
			p_embed_type: payload.embed_type ?? null,
		});

		return this.unwrap<ProjectObject>(data, error);
	}

	/**
	 * Delete a project
	 */
	public async deleteProject(id: string): Promise<void> {
		const { error } = await this.db.rpc("delete_project", {
			p_id: id,
		});

		if (error) {
			this.unwrap(null, error); // throw standard ServiceError
		}
	}

	/**
	 * Assign Tags to Project
	 */
	public async assignTags(projectId: string, tagIds: string[]): Promise<void> {
		const { error } = await this.db.rpc("assign_project_tags", {
			p_project_id: projectId,
			p_tag_ids: tagIds,
		});

		if (error) {
			this.unwrap(null, error);
		}
	}

	/**
	 * Assign Collaborators to Project
	 */
	public async assignCollaborators(
		projectId: string,
		collaboratorIds: string[],
	): Promise<void> {
		const { error } = await this.db.rpc("assign_project_collaborators", {
			p_project_id: projectId,
			p_collaborator_ids: collaboratorIds,
		});

		if (error) {
			this.unwrap(null, error);
		}
	}
}
