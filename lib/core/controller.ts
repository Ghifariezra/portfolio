import {
	badRequest,
	conflict,
	notFound,
	serverError,
	unauthorized,
	unprocessable,
} from "@lib/core/response";
import type { Context } from "hono";
import type { AppContext } from "./context";
import { ServiceError } from "./service";

// ─── Base Controller ──────────────────────────────────────────────────────────

/**
 * Base class for all controllers.
 * Provides a `handle` wrapper that catches ServiceErrors and maps
 * them to the correct HTTP response automatically.
 *
 * @example
 * export class BlogController extends BaseController {
 *   getAll = (c: Context<AppContext>) =>
 *     this.handle(c, async () => {
 *       const blogs = await this.blogService.getAll()
 *       return ok(c, blogs)
 *     })
 * }
 */
export abstract class BaseController {
	/**
	 * Wraps a handler function with automatic ServiceError mapping.
	 * Catches unknown errors and returns 500.
	 */
	protected async handle<T>(
		c: Context<AppContext>,
		fn: () => Promise<T>,
	): Promise<T | Response> {
		try {
			return await fn();
		} catch (err) {
			return this.handleError(c, err);
		}
	}

	/**
	 * Maps errors to HTTP responses.
	 * Override in subclasses for custom error handling.
	 */
	protected handleError(c: Context<AppContext>, err: unknown): Response {
		if (err instanceof ServiceError) {
			if (err.isNotFound) return notFound(c, err.message) as Response;
			if (err.isConflict) return conflict(c, err.message) as Response;
			if (err.code === "UNAUTHORIZED")
				return unauthorized(c, err.message) as Response;
			if (err.code === "VALIDATION")
				return unprocessable(c, err.message) as Response;
			if (err.code === "BAD_REQUEST")
				return badRequest(c, err.message) as Response;

			// Unhandled ServiceError — log and return 500
			console.error("[ServiceError]", err.code, err.message);
			return serverError(c) as Response;
		}

		// Unknown error
		console.error("[UnhandledError]", err);
		return serverError(c) as Response;
	}
}
