import { BaseService, type ServiceContext } from "@lib/core/service";
import type { UpsertScheduleSchema } from "@lib/shared/schemas";
import type { ScheduleObject } from "@lib/shared/types";
import type { z } from "zod";

type UpsertSchedulePayload = z.infer<typeof UpsertScheduleSchema>;

export class ScheduleService extends BaseService {
	private static instance: ScheduleService;

	private constructor(ctx: ServiceContext) {
		super(ctx);
	}

	public static getInstance(ctx: ServiceContext): ScheduleService {
		if (!ScheduleService.instance) {
			ScheduleService.instance = new ScheduleService(ctx);
		}
		return ScheduleService.instance;
	}

	/**
	 * Upsert a publishing schedule
	 */
	public async upsertSchedule(
		payload: UpsertSchedulePayload,
	): Promise<ScheduleObject> {
		const { data, error } = await this.db
			.schema("portfolio")
			.rpc("upsert_schedule", {
				p_publish_status: payload.publish_status,
				p_blog_id: payload.blog_id ?? null,
				p_project_id: payload.project_id ?? null,
				p_publish_date: payload.publish_date ?? null,
				p_scheduled_at: payload.scheduled_at ?? null,
			});

		return this.unwrap<ScheduleObject>(data, error);
	}

	/**
	 * Delete a schedule
	 */
	public async deleteSchedule(id: string): Promise<void> {
		const { error } = await this.db.schema("portfolio").rpc("delete_schedule", {
			p_id: id,
		});

		if (error) {
			this.unwrap(null, error);
		}
	}
}
