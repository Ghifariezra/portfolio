import type { AppContext } from "@lib/core/context";
import type { AzureEnv } from "@lib/env";
import type { Context } from "hono";
import { AzureClient } from "./azure.client";
import { AzureService } from "./azure.service";

// Product ID Microsoft Store: 12 karakter alfanumerik (contoh: 9NBLGGH4NNS1).
const STORE_ID = /^[A-Za-z0-9]{12}$/;

export function isValidStoreId(id: string): boolean {
    return STORE_ID.test(id);
}

type ServiceFactory = (env: AzureEnv) => AzureService;

const defaultFactory: ServiceFactory = (env) => new AzureService(new AzureClient(env));

export class AzureController {
    constructor(private readonly createService: ServiceFactory = defaultFactory) {}

    getStoreAnalytics = async (c: Context<AppContext, "/:storeId/analytics">) => {
        const storeId = c.req.param("storeId");
        if (!isValidStoreId(storeId)) {
            return c.json({ error: "invalid store id" }, 400);
        }

        // Dinormalisasi ke huruf besar: cache key memakai path huruf kecil,
        // jadi /abc dan /ABC harus berarti request ke Microsoft yang sama.
        const result = await this.createService(c.var.azure).getStoreAnalytics(storeId.toUpperCase());

        return result ? c.json(result) : c.json({ error: "not found" }, 404);
    };
}
