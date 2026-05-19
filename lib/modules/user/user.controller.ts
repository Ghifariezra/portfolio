import type { AppContext } from "@lib/core/context";
import { BaseController } from "@lib/core/controller";
import { ok } from "@lib/core/response";
import { LoginSchema, UpsertUserSchema } from "@lib/shared/schemas";
import { validateBody } from "@lib/utils/validate";
import type { Context } from "hono";
import { UserService } from "./user.service";
import { signToken } from "@lib/middleware/auth";

export class UserController extends BaseController {
	public login = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, LoginSchema);
			if (!body.ok) return body.response;

			const service = UserService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});

			const user = await service.login(body.data);
			const token = await signToken(
				{ sub: user.id, role: user.role },
				c.get("env").JWT_SECRET,
				"3d"
			);
			return ok(c, { user, token });
		});

	public upsertUser = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, UpsertUserSchema);
			if (!body.ok) return body.response;

			const service = UserService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const user = await service.upsertUser(body.data);
			return ok(c, user);
		});
}
