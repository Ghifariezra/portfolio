import type { AppContext } from "@lib/core/context";
import { BaseController } from "@lib/core/controller";
import { noContent, ok } from "@lib/core/response";
import { UpsertMessageSchema } from "@lib/shared/schemas";
import {
	UUIDParamSchema,
	validateBody,
	validateParams,
} from "@lib/utils/validate";
import type { Context } from "hono";
import { MessageService } from "./message.service";

export class MessageController extends BaseController {
	public upsertMessage = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const body = await validateBody(c, UpsertMessageSchema);
			if (!body.ok) return body.response;

			const db = c.get("db");

			// ─── INJEKSI USER_ID OTOMATIS UNTUK GUEST ───
			// Jika request datang dari rute publik (tanpa user_id)
			if (!body.data.user_id) {
				// Ambil ID dari admin utama secara dinamis
				const { data: adminUser, error } = await db
					.schema("portfolio")
					.from("users")
					.select("id")
					.limit(1)
					.single();

				if (error || !adminUser) {
					return c.json(
						{ success: false, error: "System error: Admin user not found." },
						500,
					);
				}

				body.data.user_id = adminUser.id;
			}

			const service = MessageService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			const message = await service.upsertMessage(body.data);
			return ok(c, message);
		});

	public deleteMessage = (c: Context<AppContext>) =>
		this.handle(c, async () => {
			const params = validateParams(c, UUIDParamSchema);
			if (!params.ok) return params.response;

			const service = MessageService.getInstance({
				db: c.get("db"),
				env: c.get("env"),
			});
			await service.deleteMessage(params.data.id);
			return noContent(c);
		});
}
