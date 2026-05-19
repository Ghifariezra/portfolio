import type { Env } from "@lib/config/env";
import type { SupabaseClient } from "@supabase/supabase-js";

// ─── Types ────────────────────────────────────────────────────────────────────

export type ServiceContext = {
	db: SupabaseClient;
	env: Env;
};

export type PaginationParams = {
	page?: number;
	limit?: number;
};

export type PaginationResult = {
	from: number;
	to: number;
	page: number;
	limit: number;
};

// ─── Base Service ─────────────────────────────────────────────────────────────

export abstract class BaseService {
	protected readonly db: SupabaseClient;
	protected readonly env: Env;

	constructor(ctx: ServiceContext) {
		this.db = ctx.db;
		this.env = ctx.env;
	}

	protected paginate(params: PaginationParams = {}): PaginationResult {
		const page = Math.max(1, params.page ?? 1);
		const limit = Math.min(100, Math.max(1, params.limit ?? 20));
		const from = (page - 1) * limit;
		const to = from + limit - 1;
		return { from, to, page, limit };
	}

	protected unwrap<T>(
		data: T | null,
		error: { message: string; code?: string } | null,
	): T {
		if (error) throw new ServiceError(error.message, error.code);
		if (data === null) throw new ServiceError("Not found", "NOT_FOUND");
		return data;
	}

	protected unwrapNullable<T>(
		data: T | null,
		error: { message: string; code?: string } | null,
	): T | null {
		if (error) throw new ServiceError(error.message, error.code);
		return data;
	}
}

// ─── ServiceError ─────────────────────────────────────────────────────────────

export class ServiceError extends Error {
	public readonly code: string;

	constructor(message: string, code?: string) {
		super(message);
		this.name = "ServiceError";
		this.code = code ?? "UNKNOWN";
	}

	get isNotFound(): boolean {
		return this.code === "NOT_FOUND" || this.code === "PGRST116";
	}

	get isConflict(): boolean {
		return this.code === "23505";
	}

	get isForeignKey(): boolean {
		return this.code === "23503";
	}
}
