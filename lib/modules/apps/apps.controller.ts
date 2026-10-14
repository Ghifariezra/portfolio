import type { AppContext } from "@lib/core/context";
import { BaseController } from "@lib/core/controller";
import { badRequest, noContent, ok } from "@lib/core/response";
import { AssignTagsSchema, UpsertAppSchema } from "@lib/shared/schemas";
import {
	UUIDParamSchema,
	validateBody,
	validateParams,
} from "@lib/utils/validate";
import type { Context } from "hono";
import { AppsService } from "./apps.service";

export class AppsController extends BaseController {
	public uploadImage = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await c.req.parseBody();
			const file = body["image"] as File;

			if (!file || !(file instanceof File)) {
				return badRequest(c, "No image file provided in the request.");
			}

			const service = AppsService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});

			const imageUrl = await service.uploadImage(file);

			return ok(c, { url: imageUrl });
		});

	public removeImage = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await c.req.json();

			if (!body.url) {
				return badRequest(c, "Image URL is required");
			}

			const service = AppsService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});

			await service.deleteImage(body.url);

			return noContent(c);
		});

	public getApps = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const service = AppsService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const apps = await service.getApps();

			return ok(c, apps);
		});

	public getAppById = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const params = validateParams(c, UUIDParamSchema);
			if (!params.ok) return params.response;

			const service = AppsService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const app = await service.getAppById(params.data.id);

			return ok(c, app);
		});

	public upsertApp = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, UpsertAppSchema);
			if (!body.ok) return body.response;

			const payload = { ...body.data };

			const service = AppsService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});

			const app = await service.upsertApp(payload);

			return ok(c, app);
		});

	public deleteApp = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const params = validateParams(c, UUIDParamSchema);
			if (!params.ok) return params.response;

			const service = AppsService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			await service.deleteApp(params.data.id);
			return noContent(c);
		});

	public assignTags = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, AssignTagsSchema);
			if (!body.ok) return body.response;

			const service = AppsService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});

			await service.assignTags(body.data.resource_id, body.data.tag_ids);
			return noContent(c);
		});
}
