import { BaseService, type ServiceContext } from "@lib/core/service";
import type { UpsertAppSchema } from "@lib/shared/schemas";
import type { AppListItem, AppObject } from "@lib/shared/types";
import type { z } from "zod";

type UpsertAppPayload = z.infer<typeof UpsertAppSchema>;

export class AppsService extends BaseService {
	private static instance: AppsService;

	private constructor(ctx: ServiceContext) {
		super(ctx);
	}

	public static getInstance(ctx: ServiceContext): AppsService {
		if (!AppsService.instance) {
			AppsService.instance = new AppsService(ctx);
		}
		return AppsService.instance;
	}

	public async uploadImage(file: File): Promise<string> {
		// Ambil ekstensi asli file
		const fileExt = file.name.split(".").pop();
		// Buat nama file unik agar tidak bentrok
		const fileName = `${crypto.randomUUID()}.${fileExt}`;
		const filePath = `apps/${fileName}`;

		// 1. Upload ke bucket Supabase bernama 'Portofolio-v2'
		const { error: uploadError } = await this.db.storage
			.from("Portofolio-v2")
			.upload(filePath, file);

		if (uploadError) {
			this.unwrap(null, uploadError);
		}

		// 2. Dapatkan Public URL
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
		} catch (err) {
			console.error("Gagal menghapus image dari storage:", err);
		}
	}

	public async getApps(): Promise<AppListItem[]> {
		const { data, error } = await this.db
			.schema("portfolio")
			.from("vw_app_list")
			.select("*")
			.order("created_at", { ascending: false });

		return this.unwrap<AppListItem[]>(data, error);
	}

	public async getAppById(id: string): Promise<AppListItem> {
		const { data, error } = await this.db
			.schema("portfolio")
			.from("vw_app_list")
			.select("*")
			.eq("id", id)
			.single();

		return this.unwrap<AppListItem>(data, error);
	}

	/**
	 * Upsert an app (Create or Update)
	 */
	public async upsertApp(payload: UpsertAppPayload): Promise<AppObject> {
		const { data, error } = await this.db
			.schema("portfolio")
			.rpc("upsert_app", {
				p_id: payload.id ?? null,
				p_user_id: payload.user_id,
				p_title: payload.title,
				p_description: payload.description ?? null,
				p_image: payload.image ?? null,
				p_status: payload.status,
				p_microsoft_store_id: payload.microsoft_store_id ?? null,
				p_store_url: payload.store_url ?? null,
			});

		return this.unwrap<AppObject>(data, error);
	}

	/**
	 * Delete an app
	 */
	public async deleteApp(id: string): Promise<void> {
		const { error } = await this.db.schema("portfolio").rpc("delete_app", {
			p_id: id,
		});

		if (error) {
			this.unwrap(null, error);
		}
	}

	/**
	 * Assign Tags to App
	 */
	public async assignTags(appId: string, tagIds: string[]): Promise<void> {
		const { error } = await this.db
			.schema("portfolio")
			.rpc("assign_app_tags", {
				p_app_id: appId,
				p_tag_ids: tagIds,
			});

		if (error) {
			this.unwrap(null, error);
		}
	}
}