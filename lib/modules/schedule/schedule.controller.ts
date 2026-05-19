import type { AppContext } from "@lib/core/context";
import { BaseController } from "@lib/core/controller";
import { noContent, ok } from "@lib/core/response";
import { UpsertScheduleSchema } from "@lib/shared/schemas";
import {
	UUIDParamSchema,
	validateBody,
	validateParams,
} from "@lib/utils/validate";
import type { Context } from "hono";
import { ScheduleService } from "./schedule.service";

export class ScheduleController extends BaseController {
	public upsertSchedule = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, UpsertScheduleSchema);
			if (!body.ok) return body.response;

			const service = ScheduleService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const schedule = await service.upsertSchedule(body.data);
			return ok(c, schedule);
		});

	public deleteSchedule = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const params = validateParams(c, UUIDParamSchema);
			if (!params.ok) return params.response;

			const service = ScheduleService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			await service.deleteSchedule(params.data.id);
			return noContent(c);
		});
}
