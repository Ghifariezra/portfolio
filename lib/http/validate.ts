import { UnprocessableError } from "@lib/core/errors";
import type { Context } from "hono";
import type { output, ZodType } from "zod";

function parse<S extends ZodType>(schema: S, raw: unknown): output<S> {
    const result = schema.safeParse(raw);
    if (!result.success) {
        throw new UnprocessableError(
            "Validation failed",
            result.error.issues.map((i) => ({ path: i.path.map(String).join("."), message: i.message })),
        );
    }
    return result.data as output<S>;
}

/** Body JSON yang rusak / kosong diperlakukan sebagai `undefined`, jadi jatuh ke 422. */
export async function parseBody<S extends ZodType>(c: Context, schema: S): Promise<output<S>> {
    const raw = await c.req.json().catch(() => undefined);
    return parse(schema, raw);
}

export function parseParams<S extends ZodType>(c: Context, schema: S): output<S> {
    return parse(schema, c.req.param());
}
