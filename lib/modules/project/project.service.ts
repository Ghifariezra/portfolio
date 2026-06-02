import { BaseService, type ServiceContext } from "@lib/core/service";
import type { UpsertProjectSchema } from "@lib/shared/schemas";
import type { ProjectListItem, ProjectObject } from "@lib/shared/types";
import type { z } from "zod";

type UpsertProjectPayload = z.infer<typeof UpsertProjectSchema>;

export class ProjectService extends BaseService {
	private static instance: ProjectService;

	private constructor(ctx: ServiceContext) {
		super(ctx);
	}

	public static getInstance(ctx: ServiceContext): ProjectService {
		if (!ProjectService.instance) {
			ProjectService.instance = new ProjectService(ctx);
		}
		return ProjectService.instance;
	}

	public async uploadImage(file: File): Promise<string> {
		// Ambil ekstensi asli file
		const fileExt = file.name.split(".").pop();
		// Buat nama file unik agar tidak bentrok
		const fileName = `${crypto.randomUUID()}.${fileExt}`;
		const filePath = `projects/${fileName}`;

		// 1. Upload ke bucket Supabase bernama 'portfolio-images'
		// Pastikan bucket ini sudah dibuat di dashboard Supabase dan diset 'Public'
		const { error: uploadError } = await this.db.storage
			.from("Portofolio-v2")
			.upload(filePath, file);

		if (uploadError) {
			this.unwrap(null, uploadError); // Lempar error dengan format standar service
		}

		// 2. Dapatkan Public URL
		const { data } = this.db.storage
			.from("Portofolio-v2")
			.getPublicUrl(filePath);

		return data.publicUrl;
	}

	public async deleteImage(imageUrl: string): Promise<void> {
		try {
			// Bucket name sesuai dengan yang ada di payload JSON-mu
			const bucketName = "Portofolio-v2";

			// Ekstrak path file dari URL publik
			// Pisahkan string berdasarkan "/public/Portofolio-v2/"
			const urlParts = imageUrl.split(`/public/${bucketName}/`);

			// Jika URL tidak valid atau bukan dari bucket ini, batalkan
			if (urlParts.length !== 2) return;

			const filePath = urlParts[1]; // Hasilnya: "projects/0700f5a4-...jpeg"

			// Hapus file dari Supabase Storage
			const { error } = await this.db.storage
				.from(bucketName)
				.remove([filePath]);

			if (error) {
				this.unwrap(null, error);
			}
		} catch (err) {
			console.error("Gagal menghapus image dari storage:", err);
			// Kita tidak perlu melempar error keras di sini agar jika
			// file sudah tidak ada, aplikasi tidak crash.
		}
	}

	public async getProjects(): Promise<ProjectListItem[]> {
		const { data, error } = await this.db
			.schema("portfolio")
			.from("vw_project_list")
			.select("*")
			.order("created_at", { ascending: false });

		return this.unwrap<ProjectListItem[]>(data, error);
	}

	public async getProjectById(id: string): Promise<ProjectListItem> {
		const { data, error } = await this.db
			.schema("portfolio")
			.from("vw_project_list")
			.select("*")
			.eq("id", id)
			.order("created_at", { ascending: false })
			.single();

		return this.unwrap<ProjectListItem>(data, error);
	}

	/**
	 * Upsert a project (Create or Update)
	 */
	public async upsertProject(
		payload: UpsertProjectPayload,
	): Promise<ProjectObject> {
		const { data, error } = await this.db
			.schema("portfolio")
			.rpc("upsert_project", {
				p_id: payload.id ?? null,
				p_user_id: payload.user_id,
				p_title: payload.title,
				p_slug: payload.slug,
				p_category_id: payload.category_id ?? null,
				p_description: payload.description ?? null,
				p_content: payload.content ?? null,
				p_image: payload.image ?? null,
				p_status: payload.status,
				p_progress: payload.progress,
				p_embed_url: payload.embed_url ?? null,
				p_embed_type: payload.embed_type ?? null,
			});

		return this.unwrap<ProjectObject>(data, error);
	}

	/**
	 * Delete a project
	 */
	public async deleteProject(id: string): Promise<void> {
		const { error } = await this.db.schema("portfolio").rpc("delete_project", {
			p_id: id,
		});

		if (error) {
			this.unwrap(null, error); // throw standard ServiceError
		}
	}

	/**
	 * Assign Tags to Project
	 */
	public async assignTags(projectId: string, tagIds: string[]): Promise<void> {
		const { error } = await this.db
			.schema("portfolio")
			.rpc("assign_project_tags", {
				p_project_id: projectId,
				p_tag_ids: tagIds,
			});

		if (error) {
			this.unwrap(null, error);
		}
	}

	/**
	 * Assign Collaborators to Project
	 */
	public async assignCollaborators(
		projectId: string,
		collaboratorIds: string[],
	): Promise<void> {
		const { error } = await this.db
			.schema("portfolio")
			.rpc("assign_project_collaborators", {
				p_project_id: projectId,
				p_collaborator_ids: collaboratorIds,
			});

		if (error) {
			this.unwrap(null, error);
		}
	}
}
