import type { AppContext } from "@lib/core/context";
import { badRequest, unprocessable } from "@lib/core/response";
import type { Context } from "hono";
import { z } from "zod";

// ─── Types ────────────────────────────────────────────────────────────────────

type ValidationResult<T> =
	| { ok: true; data: T }
	| { ok: false; response: Response };

// ─── Validators ───────────────────────────────────────────────────────────────

/**
 * Validates request JSON body against a Zod schema.
 * Returns `{ ok: true, data }` on success, or `{ ok: false, response }` on failure.
 *
 * @example
 * const result = await validateBody(c, CreateBlogSchema)
 * if (!result.ok) return result.response
 * const { title } = result.data
 */
export async function validateBody<T extends z.ZodTypeAny>(
	c: Context<AppContext>,
	schema: T,
): Promise<ValidationResult<z.infer<T>>> {
	let raw: unknown;

	try {
		raw = await c.req.json();
	} catch {
		return {
			ok: false,
			response: badRequest(c, "Request body must be valid JSON") as Response,
		};
	}

	const result = schema.safeParse(raw);

	if (!result.success) {
		const errors = result.error.issues
			.map((i) => `${i.path.join(".")}: ${i.message}`)
			.join(", ");

		return {
			ok: false,
			response: unprocessable(c, errors) as Response,
		};
	}

	return { ok: true, data: result.data };
}

/**
 * Validates query string params against a Zod schema.
 *
 * @example
 * const result = validateQuery(c, PaginationSchema)
 * if (!result.ok) return result.response
 * const { page, limit } = result.data
 */
export function validateQuery<T extends z.ZodTypeAny>(
	c: Context<AppContext>,
	schema: T,
): ValidationResult<z.infer<T>> {
	const raw = c.req.query();
	const result = schema.safeParse(raw);

	if (!result.success) {
		const errors = result.error.issues
			.map((i) => `${i.path.join(".")}: ${i.message}`)
			.join(", ");

		return {
			ok: false,
			response: badRequest(c, `Invalid query params: ${errors}`) as Response,
		};
	}

	return { ok: true, data: result.data };
}

/**
 * Validates route params against a Zod schema.
 *
 * @example
 * const result = validateParams(c, z.object({ id: z.string().uuid() }))
 * if (!result.ok) return result.response
 */
export function validateParams<T extends z.ZodTypeAny>(
	c: Context<AppContext>,
	schema: T,
): ValidationResult<z.infer<T>> {
	const raw = c.req.param();
	const result = schema.safeParse(raw);

	if (!result.success) {
		const errors = result.error.issues
			.map((i) => `${i.path.join(".")}: ${i.message}`)
			.join(", ");

		return {
			ok: false,
			response: badRequest(c, `Invalid route params: ${errors}`) as Response,
		};
	}

	return { ok: true, data: result.data };
}

// ─── Common Schemas ───────────────────────────────────────────────────────────

export const PaginationSchema = z.object({
	page: z.coerce.number().int().positive().default(1),
	limit: z.coerce.number().int().positive().max(100).default(20),
});

export const UUIDParamSchema = z.object({
	id: z.string().uuid("ID must be a valid UUID"),
});

export const SlugParamSchema = z.object({
	slug: z.string().min(1, "Slug is required"),
});
