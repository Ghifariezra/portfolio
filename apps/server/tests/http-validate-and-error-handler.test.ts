import type { AppContext } from "@lib/core/context";
import {
    AppError,
    BadRequestError,
    ConflictError,
    NotFoundError,
    ServiceUnavailableError,
    UnauthorizedError,
    UnprocessableError,
} from "@lib/core/errors";
import { errorHandler } from "@lib/http/error-handler";
import { parseBody, parseParams } from "@lib/http/validate";
import { AzureApiError } from "@lib/modules/azure/azure.client";
import { GithubApiError } from "@lib/modules/github/github.client";
import { idParam } from "@lib/validation/common";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

type ErrorBody = { error: { message: string; details: { path: string; message: string }[] } };

const schema = z.strictObject({
    name: z.string().min(1),
    nested: z.strictObject({ n: z.number() }).optional(),
});

function validationApp() {
    const app = new Hono<AppContext>();
    app.post("/", async (c) => c.json({ data: await parseBody(c, schema) }));
    app.get("/:id", (c) => c.json({ data: parseParams(c, idParam) }));
    app.onError(errorHandler);
    return app;
}

const post = (body: BodyInit | undefined) =>
    validationApp().request("/", { method: "POST", headers: { "Content-Type": "application/json" }, body });

describe("parseBody (partitions: valid / malformed / empty / wrong shape)", () => {
    it("returns the parsed data for a valid body", async () => {
        const res = await post(JSON.stringify({ name: "a" }));

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ data: { name: "a" } });
    });

    it.each([
        ["malformed JSON", "{not json"],
        ["an empty body", ""],
        ["no body at all", undefined],
        ["JSON null", "null"],
        ["a JSON array", "[]"],
        ["a JSON string", '"text"'],
        ["a missing required field", "{}"],
        ["an empty required string", JSON.stringify({ name: "" })],
        ["a wrong field type", JSON.stringify({ name: 5 })],
        ["an unknown key", JSON.stringify({ name: "a", extra: 1 })],
    ])("returns 422 for %s", async (_label, body) => {
        const res = await post(body);
        const json = (await res.json()) as ErrorBody;

        expect(res.status).toBe(422);
        expect(json.error.message).toBe("Validation failed");
        expect(Array.isArray(json.error.details)).toBe(true);
        expect(json.error.details.length).toBeGreaterThan(0);
    });

    it("reports a dotted path for a nested field error", async () => {
        const res = await post(JSON.stringify({ name: "a", nested: { n: "x" } }));
        const { details } = ((await res.json()) as ErrorBody).error;

        expect(details).toEqual([{ path: "nested.n", message: expect.any(String) }]);
    });

    it("reports every failing field, not just the first", async () => {
        const res = await post(JSON.stringify({ name: "", nested: { n: "x" } }));
        const paths = ((await res.json()) as ErrorBody).error.details.map((d) => d.path).sort();

        expect(paths).toEqual(["name", "nested.n"]);
    });
});

describe("parseParams", () => {
    it("returns the parsed params for a valid uuid", async () => {
        const id = crypto.randomUUID();
        const res = await validationApp().request(`/${id}`);

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ data: { id } });
    });

    it.each(["abc", "123", "not-a-uuid"])("returns 422 with the failing path for %j", async (value) => {
        const res = await validationApp().request(`/${value}`);
        const json = (await res.json()) as ErrorBody;

        expect(res.status).toBe(422);
        expect(json.error.details[0].path).toBe("id");
    });
});

function errorApp(thrower: () => never) {
    const app = new Hono<AppContext>();
    app.get("/", () => thrower());
    app.onError(errorHandler);
    return app;
}

describe("errorHandler (decision table: error type -> status + body)", () => {
    it.each([
        ["BadRequestError", () => new BadRequestError("bad"), 400, "bad"],
        ["UnauthorizedError", () => new UnauthorizedError(), 401, "Unauthorized"],
        ["NotFoundError", () => new NotFoundError(), 404, "Not found"],
        ["ConflictError", () => new ConflictError("dup"), 409, "dup"],
        ["UnprocessableError", () => new UnprocessableError("nope"), 422, "nope"],
        ["ServiceUnavailableError", () => new ServiceUnavailableError(), 503, "Service unavailable"],
        ["a bare AppError(500)", () => new AppError(500, "Database error"), 500, "Database error"],
    ])("%s -> %i", async (_label, make, status, message) => {
        const res = await errorApp(() => {
            throw make();
        }).request("/");

        expect(res.status).toBe(status);
        expect(await res.json()).toEqual({ error: { message } });
    });

    it("includes details when the AppError has them", async () => {
        const res = await errorApp(() => {
            throw new UnprocessableError("Validation failed", [{ path: "a", message: "m" }]);
        }).request("/");

        expect(await res.json()).toEqual({
            error: { message: "Validation failed", details: [{ path: "a", message: "m" }] },
        });
    });

    it.each([
        ["GithubApiError", () => new GithubApiError(403, "rate limited")],
        ["AzureApiError", () => new AzureApiError(500, "upstream down")],
    ])("%s -> 502 with a generic body (upstream detail is hidden)", async (_label, make) => {
        const res = await errorApp(() => {
            throw make();
        }).request("/");

        expect(res.status).toBe(502);
        expect(await res.json()).toEqual({ error: "upstream error" });
    });

    it("HTTPException keeps its own response", async () => {
        const res = await errorApp(() => {
            throw new HTTPException(403, { message: "forbidden by hono" });
        }).request("/");

        expect(res.status).toBe(403);
        expect(await res.text()).toBe("forbidden by hono");
    });

    it("an unknown Error -> generic 500, the message is not leaked, and it is logged", async () => {
        const spy = vi.spyOn(console, "error").mockImplementation(() => {});
        const res = await errorApp(() => {
            throw new Error("secret stack detail");
        }).request("/");

        expect(res.status).toBe(500);
        expect(await res.json()).toEqual({ error: "internal error" });
        expect(spy).toHaveBeenCalledOnce();
    });

    it("a TypeError (programming bug) is also a generic 500", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        const res = await errorApp(() => {
            throw new TypeError("x is undefined");
        }).request("/");

        expect(res.status).toBe(500);
        expect(await res.json()).toEqual({ error: "internal error" });
    });
});
