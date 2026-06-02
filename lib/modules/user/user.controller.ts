import type { AppContext } from "@lib/core/context";
import { BaseController } from "@lib/core/controller";
import { noContent, ok } from "@lib/core/response";
import { signToken } from "@lib/middleware/auth";
import { LoginSchema, UpsertUserSchema } from "@lib/shared/schemas";
import { validateBody } from "@lib/utils/validate";
import type { Context } from "hono";
import { UserService } from "./user.service";

export class UserController extends BaseController {
	public me = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const userId = c.get("userId");
			return ok(c, { userId });
		});

	public logout = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const isProd = c.get("env").APP_ENV === "production";
			const secureFlag = isProd ? "Secure;" : "";
			const sameSite = isProd ? "Strict" : "Lax";

			c.header(
				"Set-Cookie",
				`token=; HttpOnly; ${secureFlag} SameSite=${sameSite}; Path=/; Max-Age=0`,
			);

			return noContent(c);
		});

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
				"3d",
			);

			// Tentukan flag Secure dan SameSite berdasarkan environment
			const isProd = c.get("env").APP_ENV === "production";
			const secureFlag = isProd ? "Secure;" : "";
			const sameSite = isProd ? "Strict" : "Lax";

			c.header(
				"Set-Cookie",
				`token=${token}; HttpOnly; ${secureFlag} SameSite=${sameSite}; Path=/; Max-Age=259200`,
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
