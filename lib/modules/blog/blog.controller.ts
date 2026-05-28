import type { AppContext } from "@lib/core/context";
import { BaseController } from "@lib/core/controller";
import { badRequest, noContent, ok } from "@lib/core/response";
import { AssignTagsSchema, UpsertBlogSchema } from "@lib/shared/schemas";
import { compressContent, decompressContent } from "@lib/utils/compress";
import {
	UUIDParamSchema,
	validateBody,
	validateParams,
} from "@lib/utils/validate";
import type { Context } from "hono";
import { BlogService } from "./blog.service";

export class BlogController extends BaseController {
	public uploadImage = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await c.req.parseBody();
			const file = body["image"] as File;

			if (!file || !(file instanceof File)) {
				return badRequest(c, "No image file provided in the request.");
			}

			const service = BlogService.getInstance({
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

			const service = BlogService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});

			await service.deleteImage(body.url);
			return noContent(c);
		});

	public getBlogs = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const service = BlogService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const blogs = await service.getBlogs();

			const decompressedBlogs = blogs.map((blog) => ({
				...blog,
				content: decompressContent(blog.content),
			}));

			return ok(c, decompressedBlogs);
		});

	public getBlogById = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const params = validateParams(c, UUIDParamSchema);
			if (!params.ok) return params.response;

			const service = BlogService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});

			const blog = await service.getBlogById(params.data.id);

			const safeBlog = {
				...blog,
				content: blog.content ? decompressContent(blog.content) : null,
			};

			return ok(c, safeBlog);
		});

	public upsertBlog = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, UpsertBlogSchema);
			if (!body.ok) return body.response;

			const payload = {
				...body.data,
				content: body.data.content ? compressContent(body.data.content) : null,
			};

			const service = BlogService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const blog = await service.upsertBlog(payload);

			const safeBlog = {
				...blog,
				content: blog.content ? decompressContent(blog.content) : null,
			};

			return ok(c, safeBlog);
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
