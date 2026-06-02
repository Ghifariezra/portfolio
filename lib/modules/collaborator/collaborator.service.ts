import { BaseService, type ServiceContext } from "@lib/core/service";
import type {
	UpsertCollaboratorLinkSchema,
	UpsertCollaboratorSchema,
} from "@lib/shared/schemas";
import type {
	CollaboratorLinkObject,
	CollaboratorObject,
} from "@lib/shared/types";
import type { z } from "zod";

type VWCollaboratorDetails = {
	id: string;
	name: string;
	role: string | null;
	links: CollaboratorLinkObject[];
};

export class CollaboratorService extends BaseService {
	private static instance: CollaboratorService;

	private constructor(ctx: ServiceContext) {
		super(ctx);
	}

	public static getInstance(ctx: ServiceContext): CollaboratorService {
		if (!CollaboratorService.instance) {
			CollaboratorService.instance = new CollaboratorService(ctx);
		}
		return CollaboratorService.instance;
	}

	// --- Collaborators ---
	public async getCollaborators(): Promise<VWCollaboratorDetails[]> {
		const { data, error } = await this.db
			.schema("portfolio")
			.from("vw_collaborator_details")
			.select("*");

		return this.unwrap<VWCollaboratorDetails[]>(data, error);
	}

	public async upsertCollaborator(
		payload: z.infer<typeof UpsertCollaboratorSchema>,
	): Promise<CollaboratorObject> {
		const { data, error } = await this.db
			.schema("portfolio")
			.rpc("upsert_collaborator", {
				p_id: payload.id ?? null,
				p_name: payload.name,
				p_role: payload.role ?? null,
			});
		return this.unwrap<CollaboratorObject>(data, error);
	}

	public async deleteCollaborator(id: string): Promise<void> {
		const { error } = await this.db
			.schema("portfolio")
			.rpc("delete_collaborator", { p_id: id });
		if (error) this.unwrap(null, error);
	}

	// --- Collaborator Links ---
	public async upsertCollaboratorLink(
		payload: z.infer<typeof UpsertCollaboratorLinkSchema>,
	): Promise<CollaboratorLinkObject> {
		const { data, error } = await this.db
			.schema("portfolio")
			.rpc("upsert_collaborator_link", {
				p_id: payload.id ?? null,
				p_collaborator_id: payload.collaborator_id,
				p_platform: payload.platform,
				p_url: payload.url,
			});
		return this.unwrap<CollaboratorLinkObject>(data, error);
	}

	public async deleteCollaboratorLink(id: string): Promise<void> {
		const { error } = await this.db
			.schema("portfolio")
			.rpc("delete_collaborator_link", {
				p_id: id,
			});
		if (error) this.unwrap(null, error);
	}
}
