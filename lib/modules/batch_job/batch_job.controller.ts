import type { AppContext } from "@lib/core/context";
import { BaseController } from "@lib/core/controller";
import { noContent, ok } from "@lib/core/response";
import { UpsertBatchJobSchema } from "@lib/shared/schemas";
import {
	UUIDParamSchema,
	validateBody,
	validateParams,
} from "@lib/utils/validate";
import type { Context } from "hono";
import { BatchJobService } from "./batch_job.service";

export class BatchJobController extends BaseController {
	public upsertBatchJob = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, UpsertBatchJobSchema);
			if (!body.ok) return body.response;

			const service = BatchJobService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const job = await service.upsertBatchJob(body.data);
			return ok(c, job);
		});

	public deleteBatchJob = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const params = validateParams(c, UUIDParamSchema);
			if (!params.ok) return params.response;

			const service = BatchJobService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			await service.deleteBatchJob(params.data.id);
			return noContent(c);
		});
}
