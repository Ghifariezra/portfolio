import type { AppContext } from "@lib/core/context";
import { BaseController } from "@lib/core/controller";
import { noContent, ok } from "@lib/core/response";
import {
	UpsertCertificateSchema,
	UpsertSkillSchema,
} from "@lib/shared/schemas";
import {
	UUIDParamSchema,
	validateBody,
	validateParams,
} from "@lib/utils/validate";
import type { Context } from "hono";
import { ResumeService } from "./resume.service";

export class ResumeController extends BaseController {
	public getResume = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const params = validateParams(c, UUIDParamSchema);
			if (!params.ok) return params.response;

			const userId = params.data.id;
			const service = ResumeService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const resume = await service.getResumeByUserId(userId);

			return ok(c, resume);
		});

	// --- Skills ---
	public upsertSkill = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, UpsertSkillSchema);
			if (!body.ok) return body.response;

			const service = ResumeService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const skill = await service.upsertSkill(body.data);
			return ok(c, skill);
		});

	public deleteSkill = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const params = validateParams(c, UUIDParamSchema);
			if (!params.ok) return params.response;

			const service = ResumeService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			await service.deleteSkill(params.data.id);
			return noContent(c);
		});

	// --- Certificates ---
	public upsertCertificate = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, UpsertCertificateSchema);
			if (!body.ok) return body.response;

			const service = ResumeService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const cert = await service.upsertCertificate(body.data);
			return ok(c, cert);
		});

	public deleteCertificate = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const params = validateParams(c, UUIDParamSchema);
			if (!params.ok) return params.response;

			const service = ResumeService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			await service.deleteCertificate(params.data.id);
			return noContent(c);
		});
}
