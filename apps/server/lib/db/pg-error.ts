import { AppError, BadRequestError, ConflictError, NotFoundError, UnprocessableError } from "@lib/core/errors";

export interface PgError {
    code?: string;
    message: string;
    details?: string | null;
    hint?: string | null;
}

/** Terjemahkan error Postgres / PostgREST ke AppError (dan HTTP status). */
export function fromPg(err: PgError): AppError {
    switch (err.code) {
        case "PGRST116": // .single() tidak menemukan baris
        case "P0002":
            return new NotFoundError();
        case "23505":
            return new ConflictError("Duplicate value (unique constraint)", err.details ?? err.message);
        case "23503":
            return new UnprocessableError(
                "Referenced record does not exist or is still in use",
                err.details ?? err.message,
            );
        case "23514":
            return new UnprocessableError("Value violates a data rule", err.message);
        case "23502":
            return new UnprocessableError("A required field is missing", err.message);
        case "22P02":
        case "22023":
        case "22007":
        case "22008":
            return new BadRequestError("Invalid input", err.message);
        default:
            console.error("[db]", err);
            return new AppError(500, "Database error");
    }
}

export function unwrap<T>(res: { data: unknown; error: PgError | null }): T {
    if (res.error) throw fromPg(res.error);
    return res.data as T;
}
