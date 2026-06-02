import { BaseService, type ServiceContext } from "@lib/core/service";
import type { LoginSchema, UpsertUserSchema } from "@lib/shared/schemas";
import type { UserObject } from "@lib/shared/types";
import type { z } from "zod";

type UpsertUserPayload = z.infer<typeof UpsertUserSchema>;
type LoginPayload = z.infer<typeof LoginSchema>;

export class UserService extends BaseService {
	private static instance: UserService;

	private constructor(ctx: ServiceContext) {
		super(ctx);
	}

	public static getInstance(ctx: ServiceContext): UserService {
		if (!UserService.instance) {
			UserService.instance = new UserService(ctx);
		}
		return UserService.instance;
	}

	/**
	 * Login/Authenticate returning UserObject
	 */
	public async login(payload: LoginPayload): Promise<UserObject> {
		const { data, error } = await this.db
			.schema("portfolio")
			.rpc("login_user", {
				p_email: payload.email,
				p_password: payload.password,
			});

		return this.unwrap<UserObject>(data[0], error);
	}

	/**
	 * Upsert user profile
	 */
	public async upsertUser(payload: UpsertUserPayload): Promise<UserObject> {
		const { data, error } = await this.db
			.schema("portfolio")
			.rpc("upsert_user", {
				p_username: payload.username,
				p_email: payload.email,
				p_role: payload.role,
				p_about_me: payload.about_me ?? null,
				p_fullname: payload.fullname ?? null,
				p_image: payload.image ?? null,
				p_cv_url: payload.cv_url ?? null,
				p_linkedin: payload.linkedin ?? null,
				p_github: payload.github ?? null,
			});

		return this.unwrap<UserObject>(data[0], error);
	}
}
