import { BaseService, type ServiceContext } from "@lib/core/service";
import type {
	UpsertCategorySchema,
	UpsertTagSchema,
} from "@lib/shared/schemas";
import type { CategoryObject, TagObject } from "@lib/shared/types";
import type { z } from "zod";

type UpsertTagPayload = z.infer<typeof UpsertTagSchema>;
type UpsertCategoryPayload = z.infer<typeof UpsertCategorySchema>;

export class TaxonomyService extends BaseService {
	private static instance: TaxonomyService;

	private constructor(ctx: ServiceContext) {
		super(ctx);
	}

	public static getInstance(ctx: ServiceContext): TaxonomyService {
		if (!TaxonomyService.instance) {
			TaxonomyService.instance = new TaxonomyService(ctx);
		}
		return TaxonomyService.instance;
	}

	// --- Tags ---
	public async getAllTags(): Promise<TagObject[]> {
		const { data, error } = await this.db
			.schema("portfolio")
			.from("tags")
			.select("*")
			.order("name", { ascending: true });

		return this.unwrap<TagObject[]>(data, error);
	}

	public async upsertTag(payload: UpsertTagPayload): Promise<TagObject> {
		const { data, error } = await this.db
			.schema("portfolio")
			.rpc("upsert_tag", {
				p_id: payload.id ?? null,
				p_name: payload.name,
				p_slug: payload.slug,
			});

		return this.unwrap<TagObject>(data, error);
	}

	public async deleteTag(id: string): Promise<void> {
		const { error } = await this.db
			.schema("portfolio")
			.rpc("delete_tag", { p_id: id });
		if (error) this.unwrap(null, error);
	}

	// --- Categories ---
	public async getAllCategories(): Promise<CategoryObject[]> {
		const { data, error } = await this.db
			.schema("portfolio")
			.from("categories")
			.select("*")
			.order("created_at", { ascending: true });

		return this.unwrap<CategoryObject[]>(data, error);
	}

	public async upsertCategory(
		payload: UpsertCategoryPayload,
	): Promise<CategoryObject> {
		const { data, error } = await this.db
			.schema("portfolio")
			.rpc("upsert_category", {
				p_id: payload.id ?? null,
				p_name: payload.name,
				p_slug: payload.slug,
			});

		return this.unwrap<CategoryObject>(data, error);
	}

	public async deleteCategory(id: string): Promise<void> {
		const { error } = await this.db
			.schema("portfolio")
			.rpc("delete_category", { p_id: id });
		if (error) this.unwrap(null, error);
	}
}
