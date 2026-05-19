import { BaseService, type ServiceContext } from "@lib/core/service";
import type {
	LockContentSchema,
	UnlockContentSchema,
} from "@lib/shared/schemas";
import type { LockObject } from "@lib/shared/types";
import type { z } from "zod";

export class LockService extends BaseService {
	private static instance: LockService;

	private constructor(ctx: ServiceContext) {
		super(ctx);
	}

	public static getInstance(ctx: ServiceContext): LockService {
		if (!LockService.instance) {
			LockService.instance = new LockService(ctx);
		}
		return LockService.instance;
	}

	public async lockContent(
		payload: z.infer<typeof LockContentSchema>,
	): Promise<LockObject> {
		const { data, error } = await this.db.rpc("lock_content", {
			p_locked_by: payload.locked_by,
			p_blog_id: payload.blog_id ?? null,
			p_project_id: payload.project_id ?? null,
		});
		return this.unwrap<LockObject>(data, error);
	}

	public async unlockContent(
		payload: z.infer<typeof UnlockContentSchema>,
	): Promise<void> {
		const { error } = await this.db.rpc("unlock_content", {
			p_blog_id: payload.blog_id ?? null,
			p_project_id: payload.project_id ?? null,
		});
		if (error) this.unwrap(null, error);
	}
}
