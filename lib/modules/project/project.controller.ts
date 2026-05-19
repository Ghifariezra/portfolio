import type { AppContext } from "@lib/core/context";
import { BaseController } from "@lib/core/controller";
import { noContent, ok } from "@lib/core/response";
import {
	AssignCollaboratorsSchema,
	AssignTagsSchema,
	UpsertProjectSchema,
} from "@lib/shared/schemas";
import {
	UUIDParamSchema,
	validateBody,
	validateParams,
} from "@lib/utils/validate";
import type { Context } from "hono";
import { ProjectService } from "./project.service";

export class ProjectController extends BaseController {
	public upsertProject = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, UpsertProjectSchema);
			if (!body.ok) return body.response;

			const service = ProjectService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const project = await service.upsertProject(body.data);
			return ok(c, project);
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
