import type { AppContext } from "@lib/core/context";
import type { Context } from "hono";

// ─── Types ────────────────────────────────────────────────────────────────────

export type ApiResponse<T = unknown> = {
	success: boolean;
	data?: T;
	error?: string;
	message?: string;
	meta?: Record<string, unknown>;
};

export type PaginatedMeta = {
	page: number;
	limit: number;
	total: number;
	totalPages: number;
};

// ─── Success Responses ────────────────────────────────────────────────────────

export function ok<T>(
	c: Context<AppContext>,
	data: T,
	meta?: Record<string, unknown>,
) {
	return c.json<ApiResponse<T>>(
		{ success: true, data, ...(meta ? { meta } : {}) },
		200,
	);
}

export function created<T>(c: Context<AppContext>, data: T) {
	return c.json<ApiResponse<T>>({ success: true, data }, 201);
}

export function noContent(c: Context<AppContext>) {
	return c.body(null, 204);
}

export function paginated<T>(
	c: Context<AppContext>,
	data: T[],
	meta: PaginatedMeta,
) {
	return c.json<ApiResponse<T[]>>({ success: true, data, meta }, 200);
}

// ─── Error Responses ──────────────────────────────────────────────────────────

export function badRequest(c: Context<AppContext>, error: string) {
	return c.json<ApiResponse>({ success: false, error }, 400);
}

export function unauthorized(c: Context<AppContext>, error = "Unauthorized") {
	return c.json<ApiResponse>({ success: false, error }, 401);
}

export function forbidden(c: Context<AppContext>, error = "Forbidden") {
	return c.json<ApiResponse>({ success: false, error }, 403);
}

export function notFound(c: Context<AppContext>, error = "Resource not found") {
	return c.json<ApiResponse>({ success: false, error }, 404);
}

export function conflict(c: Context<AppContext>, error: string) {
	return c.json<ApiResponse>({ success: false, error }, 409);
}

export function unprocessable(c: Context<AppContext>, error: string) {
	return c.json<ApiResponse>({ success: false, error }, 422);
}

export function tooManyRequests(
	c: Context<AppContext>,
	error = "Too many requests",
) {
	return c.json<ApiResponse>({ success: false, error }, 429);
}

export function serverError(
	c: Context<AppContext>,
	error = "Internal server error",
) {
	return c.json<ApiResponse>({ success: false, error }, 500);
}
