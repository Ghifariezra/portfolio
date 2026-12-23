import type { AppContext } from "@lib/core/context";
import { AppError } from "@lib/core/errors";
import { AzureApiError } from "@lib/modules/azure/azure.client";
import { GithubApiError } from "@lib/modules/github/github.client";
import type { ErrorHandler } from "hono";
import { HTTPException } from "hono/http-exception";

/** Satu-satunya tempat error diterjemahkan jadi response HTTP. */
export const errorHandler: ErrorHandler<AppContext> = (err, c) => {
    if (err instanceof AppError) {
        return c.json({ error: { message: err.message, details: err.details } }, err.status);
    }
    if (err instanceof GithubApiError || err instanceof AzureApiError) {
        return c.json({ error: "upstream error" }, 502);
    }
    if (err instanceof HTTPException) return err.getResponse();

    console.error("[unhandled]", err);
    return c.json({ error: "internal error" }, 500);
};
