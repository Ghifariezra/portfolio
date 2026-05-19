import { BaseService, type ServiceContext } from "@lib/core/service";
import type { UpsertBatchJobSchema } from "@lib/shared/schemas";
import type { BatchJobObject } from "@lib/shared/types";
import type { z } from "zod";

export class BatchJobService extends BaseService {
	private static instance: BatchJobService;

	private constructor(ctx: ServiceContext) {
		super(ctx);
	}

	public static getInstance(ctx: ServiceContext): BatchJobService {
		if (!BatchJobService.instance) {
			BatchJobService.instance = new BatchJobService(ctx);
		}
		return BatchJobService.instance;
	}

	public async upsertBatchJob(
		payload: z.infer<typeof UpsertBatchJobSchema>,
	): Promise<BatchJobObject> {
		const { data, error } = await this.db.rpc("upsert_batch_job", {
			p_id: payload.id ?? null,
			p_entity_type: payload.entity_type,
			p_entity_id: payload.entity_id,
			p_action: payload.action,
			p_scheduled_at: payload.scheduled_at,
			p_status: payload.status,
			p_executed_at: payload.executed_at ?? null,
			p_error_message: payload.error_message ?? null,
			p_created_by: payload.created_by ?? null,
		});
		return this.unwrap<BatchJobObject>(data, error);
	}

	public async deleteBatchJob(id: string): Promise<void> {
		const { error } = await this.db.rpc("delete_batch_job", { p_id: id });
		if (error) this.unwrap(null, error);
	}
}
