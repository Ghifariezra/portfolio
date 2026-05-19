import type { AppContext } from "@lib/core/context";
import { BaseController } from "@lib/core/controller";
import { noContent, ok } from "@lib/core/response";
import { LockContentSchema, UnlockContentSchema } from "@lib/shared/schemas";
import { validateBody } from "@lib/utils/validate";
import type { Context } from "hono";
import { LockService } from "./lock.service";

export class LockController extends BaseController {
	public lockContent = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, LockContentSchema);
			if (!body.ok) return body.response;

			const service = LockService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const lock = await service.lockContent(body.data);
			return ok(c, lock);
		});

	public unlockContent = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, UnlockContentSchema);
			if (!body.ok) return body.response;

			const service = LockService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			await service.unlockContent(body.data);
			return noContent(c);
		});
}
