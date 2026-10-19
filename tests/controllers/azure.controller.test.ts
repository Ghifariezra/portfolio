import type { AppContext } from "@lib/core/context";
import type { StoreAnalytics } from "@lib/dto/azure.dto";
import type { AzureEnv } from "@lib/env";
import { AzureController, isValidStoreId } from "@lib/modules/azure/azure.controller";
import type { AzureService } from "@lib/modules/azure/azure.service";
import { Hono } from "hono";
import { describe, expect, it, vi } from "vitest";

const azureEnv: AzureEnv = {
    TENANT_ID: "tenant",
    GRANT_TYPE: "client_credentials",
    CLIENT_ID: "cid",
    CLIENT_SECRET: "secret",
    RESOURCE: "https://manage.devcenter.microsoft.com",
};

const analytics: StoreAnalytics = {
    applicationId: "9NBLGGH4NNS1",
    range: { startDate: "2021-10-19", endDate: "2026-10-19" },
    totalInstalls: 5,
    topRegions: [{ market: "Indonesia", installCount: 5, percentage: 100 }],
    dataFreshnessAt: null,
};

function build(result: StoreAnalytics | null = analytics) {
    const getStoreAnalytics = vi.fn(async (_id: string) => result);
    const createService = vi.fn((_env: AzureEnv) => ({ getStoreAnalytics }) as unknown as AzureService);

    const app = new Hono<AppContext>();
    app.use("*", async (c, next) => {
        c.set("azure", azureEnv);
        await next();
    });
    app.get("/:storeId/analytics", new AzureController(createService).getStoreAnalytics);

    return { app, createService, getStoreAnalytics };
}

describe("AzureController.getStoreAnalytics", () => {
    it("returns 400 and never creates a service for an invalid store id", async () => {
        const { app, createService } = build();
        const res = await app.request("/short/analytics");

        expect(res.status).toBe(400);
        expect(createService).not.toHaveBeenCalled();
    });

    it("returns 404 when the service returns null", async () => {
        const { app } = build(null);
        const res = await app.request("/9NBLGGH4NNS1/analytics");

        expect(res.status).toBe(404);
        expect(await res.json()).toEqual({ error: "not found" });
    });

    it("returns 200 and passes the Azure env from context to the service", async () => {
        const { app, createService } = build();
        const res = await app.request("/9NBLGGH4NNS1/analytics");

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual(analytics);
        expect(createService).toHaveBeenCalledWith(azureEnv);
    });

    it("upper-cases the store id before asking the service", async () => {
        const { app, getStoreAnalytics } = build();
        await app.request("/9nblggh4nns1/analytics");

        expect(getStoreAnalytics).toHaveBeenCalledWith("9NBLGGH4NNS1");
    });
});

describe("isValidStoreId", () => {
    it.each(["9NBLGGH4NNS1", "9nblggh4nns1", "ABC123DEF456"])("accepts %s", (id) => {
        expect(isValidStoreId(id)).toBe(true);
    });

    it.each([
        "",
        "ABC123DEF45",
        "ABC123DEF4567",
        "9NBLGGH4NNS!",
        "9NBLGGH4 NS1",
        "../../etc/pw",
    ])("rejects %j", (id) => {
        expect(isValidStoreId(id)).toBe(false);
    });
});
