import type { AppContext } from "@lib/core/context";
import { BaseController } from "@lib/core/controller";
import { noContent, ok } from "@lib/core/response";
import { AssignTagsSchema, UpsertBlogSchema } from "@lib/shared/schemas";
import {
	UUIDParamSchema,
	validateBody,
	validateParams,
} from "@lib/utils/validate";
import type { Context } from "hono";
import { BlogService } from "./blog.service";

export class BlogController extends BaseController {
	public upsertBlog = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, UpsertBlogSchema);
			if (!body.ok) return body.response;

			const service = BlogService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const blog = await service.upsertBlog(body.data);
			return ok(c, blog);
		});

	public deleteBlog = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const params = validateParams(c, UUIDParamSchema);
			if (!params.ok) return params.response;

			const service = BlogService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			await service.deleteBlog(params.data.id);
			return noContent(c);
		});

	public assignTags = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, AssignTagsSchema);
			if (!body.ok) return body.response;

			const service = BlogService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			// AssignTagsSchema ensures resource_id and tag_ids exist
			await service.assignTags(body.data.resource_id, body.data.tag_ids);
			return noContent(c);
		});
}
