import { BaseService, type ServiceContext } from "@lib/core/service";
import type { UpsertBlogSchema } from "@lib/shared/schemas";
import type { BlogListItem, BlogObject } from "@lib/shared/types";
import type { z } from "zod";

type UpsertBlogPayload = z.infer<typeof UpsertBlogSchema>;

export class BlogService extends BaseService {
	private static instance: BlogService;

	private constructor(ctx: ServiceContext) {
		super(ctx);
	}

	public static getInstance(ctx: ServiceContext): BlogService {
		if (!BlogService.instance) {
			BlogService.instance = new BlogService(ctx);
		}
		return BlogService.instance;
	}

	public async uploadImage(file: File): Promise<string> {
		const fileExt = file.name.split(".").pop();
		const fileName = `${crypto.randomUUID()}.${fileExt}`;
		const filePath = `blogs/${fileName}`;

		const { error: uploadError } = await this.db.storage
			.from("Portofolio-v2")
			.upload(filePath, file);

		if (uploadError) {
			this.unwrap(null, uploadError);
		}

		const { data } = this.db.storage
			.from("Portofolio-v2")
			.getPublicUrl(filePath);

		return data.publicUrl;
	}

	public async deleteImage(imageUrl: string): Promise<void> {
		try {
			const bucketName = "Portofolio-v2";
			const urlParts = imageUrl.split(`/public/${bucketName}/`);
			if (urlParts.length !== 2) return;

			const filePath = urlParts[1];
			const { error } = await this.db.storage
				.from(bucketName)
				.remove([filePath]);

			if (error) {
				this.unwrap(null, error);
			}
		} catch {
			// Tidak crash jika file sudah tidak ada
		}
	}

	public async getBlogs(): Promise<BlogListItem[]> {
		const { data, error } = await this.db
			.schema("portfolio")
			.from("vw_blog_list")
			.select("*")
			.order("created_at", { ascending: false });

		return this.unwrap<BlogListItem[]>(data, error);
	}

	public async getBlogById(id: string): Promise<BlogObject> {
		const { data, error } = await this.db
			.schema("portfolio")
			.from("vw_blog_list")
			.select("*")
			.eq("id", id)
			.order("created_at", { ascending: false })
			.single();

		return this.unwrap<BlogObject>(data, error);
	}

	/**
	 * Upsert a blog (Create or Update)
	 */
	public async upsertBlog(payload: UpsertBlogPayload): Promise<BlogObject> {
		const { data, error } = await this.db
			.schema("portfolio")
			.rpc("upsert_blog", {
				p_id: payload.id ?? null,
				p_user_id: payload.user_id,
				p_title: payload.title,
				p_slug: payload.slug,
				p_description: payload.description ?? null,
				p_content: payload.content ?? null,
				p_image: payload.image ?? null,
				p_type_language: payload.type_language ?? null,
				p_progress: payload.progress,
				p_embed_url: payload.embed_url ?? null,
				p_embed_type: payload.embed_type ?? null,
			});

		return this.unwrap<BlogObject>(data, error);
	}

	/**
	 * Delete a blog
	 */
	public async deleteBlog(id: string): Promise<void> {
		const { error } = await this.db.schema("portfolio").rpc("delete_blog", {
			p_id: id,
		});

		if (error) {
			this.unwrap(null, error);
		}
	}

	/**
	 * Assign Tags to Blog
	 */
	public async assignTags(blogId: string, tagIds: string[]): Promise<void> {
		const { error } = await this.db
			.schema("portfolio")
			.rpc("assign_blog_tags", {
				p_blog_id: blogId,
				p_tag_ids: tagIds,
			});

		if (error) {
			this.unwrap(null, error);
		}
	}
}
