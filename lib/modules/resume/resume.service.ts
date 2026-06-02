import { BaseService, type ServiceContext } from "@lib/core/service";
import type {
	UpsertCertificateSchema,
	UpsertSkillSchema,
} from "@lib/shared/schemas";
import type { CertificateObject, SkillObject } from "@lib/shared/types";
import type { z } from "zod";

export class ResumeService extends BaseService {
	private static instance: ResumeService;

	private constructor(ctx: ServiceContext) {
		super(ctx);
	}

	public static getInstance(ctx: ServiceContext): ResumeService {
		if (!ResumeService.instance) {
			ResumeService.instance = new ResumeService(ctx);
		}
		return ResumeService.instance;
	}

	public async getResumeByUserId(userId: string) {
		const { data, error } = await this.db
			.schema("portfolio")
			.from("vw_user_resume")
			.select("*")
			.eq("user_id", userId)
			.limit(1)
			.single();
		return this.unwrap(data, error);
	}

	// --- Skills ---
	public async upsertSkill(
		payload: z.infer<typeof UpsertSkillSchema>,
	): Promise<SkillObject> {
		const { data, error } = await this.db
			.schema("portfolio")
			.rpc("upsert_skill", {
				p_id: payload.id ?? null,
				p_user_id: payload.user_id,
				p_name: payload.name,
				p_type_skill: payload.type_skill,
				p_image: payload.image ?? null,
			});
		return this.unwrap<SkillObject>(data, error);
	}

	public async deleteSkill(id: string): Promise<void> {
		const { error } = await this.db
			.schema("portfolio")
			.rpc("delete_skill", { p_id: id });
		if (error) this.unwrap(null, error);
	}

	// --- Certificates ---
	public async upsertCertificate(
		payload: z.infer<typeof UpsertCertificateSchema>,
	): Promise<CertificateObject> {
		const { data, error } = await this.db
			.schema("portfolio")
			.rpc("upsert_certificate", {
				p_id: payload.id ?? null,
				p_user_id: payload.user_id,
				p_name: payload.name,
				p_type_certified: payload.type_certified,
				p_image: payload.image ?? null,
			});
		return this.unwrap<CertificateObject>(data, error);
	}

	public async deleteCertificate(id: string): Promise<void> {
		const { error } = await this.db
			.schema("portfolio")
			.rpc("delete_certificate", { p_id: id });
		if (error) this.unwrap(null, error);
	}
}
