import type { AppContext } from "@lib/core/context";
import { BaseController } from "@lib/core/controller";
import { noContent, ok } from "@lib/core/response";
import { UpsertCategorySchema, UpsertTagSchema } from "@lib/shared/schemas";
import {
	UUIDParamSchema,
	validateBody,
	validateParams,
} from "@lib/utils/validate";
import type { Context } from "hono";
import { TaxonomyService } from "./taxonomy.service";

export class TaxonomyController extends BaseController {
	// --- Tags ---

	public getAllTags = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const service = TaxonomyService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const tags = await service.getAllTags();
			return ok(c, tags);
		});

	public upsertTag = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, UpsertTagSchema);
			if (!body.ok) return body.response;

			const service = TaxonomyService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const tag = await service.upsertTag(body.data);
			return ok(c, tag);
		});

	public deleteTag = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const params = validateParams(c, UUIDParamSchema);
			if (!params.ok) return params.response;

			const service = TaxonomyService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			await service.deleteTag(params.data.id);
			return noContent(c);
		});

	// --- Categories ---

	public getAllCategories = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const service = TaxonomyService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const categories = await service.getAllCategories();
			return ok(c, categories);
		});

	public upsertCategory = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, UpsertCategorySchema);
			if (!body.ok) return body.response;

			console.log("Upserting category with data:", body.data);

			const service = TaxonomyService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const category = await service.upsertCategory(body.data);
			return ok(c, category);
		});

	public deleteCategory = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const params = validateParams(c, UUIDParamSchema);
			if (!params.ok) return params.response;

			const service = TaxonomyService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			await service.deleteCategory(params.data.id);
			return noContent(c);
		});
}
