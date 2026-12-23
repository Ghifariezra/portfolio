import {
    AppError,
    BadRequestError,
    ConflictError,
    NotFoundError,
    ServiceUnavailableError,
    UnauthorizedError,
    UnprocessableError,
} from "@lib/core/errors";
import { fromPg, unwrap } from "@lib/db/pg-error";
import { describe, expect, it, vi } from "vitest";

type ErrorCtor = new (message?: string) => AppError;

describe("AppError subclasses (decision table: class -> status + default message)", () => {
    const table: [string, ErrorCtor, number, string][] = [
        ["BadRequestError", BadRequestError, 400, "Bad request"],
        ["UnauthorizedError", UnauthorizedError, 401, "Unauthorized"],
        ["NotFoundError", NotFoundError, 404, "Not found"],
        ["ConflictError", ConflictError, 409, "Conflict"],
        ["UnprocessableError", UnprocessableError, 422, "Unprocessable entity"],
        ["ServiceUnavailableError", ServiceUnavailableError, 503, "Service unavailable"],
    ];

    it.each(table)("%s maps to status %i with its default message", (_name, Ctor, status, message) => {
        const err = new Ctor();
        expect(err.status).toBe(status);
        expect(err.message).toBe(message);
    });

    it.each(table)("%s keeps a custom message", (_name, Ctor) => {
        expect(new Ctor("custom").message).toBe("custom");
    });

    it.each(table)("%s is an AppError and an Error, and carries its own class name", (name, Ctor) => {
        const err = new Ctor();
        expect(err).toBeInstanceOf(AppError);
        expect(err).toBeInstanceOf(Error);
        expect(err.name).toBe(name);
    });

    it.each([
        ["BadRequestError", BadRequestError],
        ["ConflictError", ConflictError],
        ["UnprocessableError", UnprocessableError],
    ] as const)("%s passes details through", (_name, Ctor) => {
        expect(new Ctor("m", { field: "x" }).details).toEqual({ field: "x" });
    });

    it.each([
        ["UnauthorizedError", UnauthorizedError],
        ["NotFoundError", NotFoundError],
        ["ServiceUnavailableError", ServiceUnavailableError],
    ] as const)("%s never has details", (_name, Ctor) => {
        expect(new Ctor().details).toBeUndefined();
    });

    it("a plain AppError exposes the status it was constructed with", () => {
        expect(new AppError(500, "boom").status).toBe(500);
    });
});

describe("fromPg (equivalence partitions of Postgres / PostgREST error codes)", () => {
    it.each([
        ["PGRST116", "single() found no row", NotFoundError, 404],
        ["P0002", "no_data_found", NotFoundError, 404],
        ["23505", "unique_violation", ConflictError, 409],
        ["23503", "foreign_key_violation", UnprocessableError, 422],
        ["23514", "check_violation", UnprocessableError, 422],
        ["23502", "not_null_violation", UnprocessableError, 422],
        ["22P02", "invalid_text_representation", BadRequestError, 400],
        ["22023", "invalid_parameter_value", BadRequestError, 400],
        ["22007", "invalid_datetime_format", BadRequestError, 400],
        ["22008", "datetime_field_overflow", BadRequestError, 400],
    ] as const)("%s (%s) maps to the expected error class and status", (code, _label, Ctor, status) => {
        const err = fromPg({ code, message: "pg message" });
        expect(err).toBeInstanceOf(Ctor);
        expect(err.status).toBe(status);
    });

    it.each([["99999"], ["42P01"], ["PGRST301"], [""], [undefined]])(
        "an unmapped code %j becomes a generic 500 and is logged",
        (code) => {
            const spy = vi.spyOn(console, "error").mockImplementation(() => {});
            const err = fromPg({ code, message: "secret internal detail" });

            expect(err.constructor).toBe(AppError);
            expect(err.status).toBe(500);
            expect(err.message).toBe("Database error");
            expect(err.details).toBeUndefined();
            expect(spy).toHaveBeenCalledOnce();
        },
    );

    it("never leaks the raw Postgres message of an unmapped error to the client", () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        const err = fromPg({ code: "XX000", message: "relation public.secret does not exist" });
        expect(JSON.stringify(err.details ?? "")).not.toContain("secret");
        expect(err.message).not.toContain("secret");
    });

    describe("details selection (decision table: has details? -> which text is exposed)", () => {
        it.each([
            ["23505", "the detail", "the detail"],
            ["23505", null, "pg message"],
            ["23505", undefined, "pg message"],
            ["23503", "the detail", "the detail"],
            ["23503", null, "pg message"],
        ] as const)("%s with details=%j exposes %j", (code, details, expected) => {
            expect(fromPg({ code, message: "pg message", details }).details).toBe(expected);
        });

        it("23514 and 23502 always expose the message, ignoring details", () => {
            expect(fromPg({ code: "23514", message: "pg message", details: "d" }).details).toBe("pg message");
            expect(fromPg({ code: "23502", message: "pg message", details: "d" }).details).toBe("pg message");
        });

        it("22xxx input errors expose the message", () => {
            expect(fromPg({ code: "22P02", message: "bad uuid" }).details).toBe("bad uuid");
        });
    });
});

describe("unwrap", () => {
    it("returns data when there is no error", () => {
        expect(unwrap<number[]>({ data: [1, 2], error: null })).toEqual([1, 2]);
    });

    it("returns null data as-is (maybeSingle with no row)", () => {
        expect(unwrap({ data: null, error: null })).toBeNull();
    });

    it("throws the translated AppError when there is an error", () => {
        expect(() => unwrap({ data: null, error: { code: "23505", message: "dup" } })).toThrow(ConflictError);
    });

    it("prefers the error over any data that came with it", () => {
        expect(() => unwrap({ data: [1], error: { code: "PGRST116", message: "x" } })).toThrow(NotFoundError);
    });
});
