import type { AppContext } from "@lib/core/context";
import { BaseController } from "@lib/core/controller";
import { noContent, ok } from "@lib/core/response";
import {
	UpsertCollaboratorLinkSchema,
	UpsertCollaboratorSchema,
} from "@lib/shared/schemas";
import {
	UUIDParamSchema,
	validateBody,
	validateParams,
} from "@lib/utils/validate";
import type { Context } from "hono";
import { CollaboratorService } from "./collaborator.service";

export class CollaboratorController extends BaseController {
	// --- Collaborators ---
	public getCollaborators = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const service = CollaboratorService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const collabs = await service.getCollaborators();
			return ok(c, collabs);
		});

	public upsertCollaborator = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, UpsertCollaboratorSchema);
			if (!body.ok) return body.response;

			const service = CollaboratorService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const collab = await service.upsertCollaborator(body.data);
			return ok(c, collab);
		});

	public deleteCollaborator = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const params = validateParams(c, UUIDParamSchema);
			if (!params.ok) return params.response;

			const service = CollaboratorService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			await service.deleteCollaborator(params.data.id);
			return noContent(c);
		});

	// --- Collaborator Links ---
	public upsertCollaboratorLink = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, UpsertCollaboratorLinkSchema);
			if (!body.ok) return body.response;

			const service = CollaboratorService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const link = await service.upsertCollaboratorLink(body.data);
			return ok(c, link);
		});

	public deleteCollaboratorLink = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const params = validateParams(c, UUIDParamSchema);
			if (!params.ok) return params.response;

			const service = CollaboratorService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			await service.deleteCollaboratorLink(params.data.id);
			return noContent(c);
		});
}
