import { BaseService, type ServiceContext } from "@lib/core/service";
import type { UpsertMessageSchema } from "@lib/shared/schemas";
import type { MessageObject } from "@lib/shared/types";
import type { z } from "zod";

export class MessageService extends BaseService {
	private static instance: MessageService;

	private constructor(ctx: ServiceContext) {
		super(ctx);
	}

	public static getInstance(ctx: ServiceContext): MessageService {
		if (!MessageService.instance) {
			MessageService.instance = new MessageService(ctx);
		}
		return MessageService.instance;
	}

	public async upsertMessage(
		payload: z.infer<typeof UpsertMessageSchema>,
	): Promise<MessageObject> {
		const { data, error } = await this.db
			.schema("portfolio")
			.rpc("upsert_message", {
				p_id: payload.id ?? null,
				// biome-ignore lint/style/noNonNullAssertion: ...
				p_user_id: payload.user_id!,
				p_name: payload.name,
				p_email: payload.email,
				p_message: payload.message,
				p_phone_number: payload.phone_number ?? null,
				p_status: payload.status,
			});
		return this.unwrap<MessageObject>(data, error);
	}

	public async deleteMessage(id: string): Promise<void> {
		const { error } = await this.db
			.schema("portfolio")
			.rpc("delete_message", { p_id: id });
		if (error) this.unwrap(null, error);
	}
}
