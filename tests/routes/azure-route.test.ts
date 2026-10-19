import { sharedTokenCache } from "@lib/modules/azure/azure.client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app";
import { MemoryCacheStore } from "../helpers/memory-cache-store";

const env = {
    TENANT_ID: "tenant",
    GRANT_TYPE: "client_credentials",
    CLIENT_ID: "cid",
    CLIENT_SECRET: "secret",
    RESOURCE: "https://manage.devcenter.microsoft.com",
};

function mockMicrosoft(status = 200) {
    return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
        const url = new URL(String(input));
        if (url.pathname.endsWith("/oauth2/token")) {
            return new Response(JSON.stringify({ access_token: "tok", expires_in: "3600" }));
        }
        if (status !== 200) return new Response(null, { status });
        return url.searchParams.get("groupby") === "market"
            ? new Response(JSON.stringify({ Value: [{ applicationId: "A", market: "ID", acquisitionQuantity: 5 }] }))
            : new Response(JSON.stringify({ Value: [{ applicationId: "A", acquisitionQuantity: 5 }] }));
    });
}

const newApp = () => createApp({ cacheStore: new MemoryCacheStore() });
const path = "/azure/apps/9NBLGGH4NNS1/analytics";

afterEach(() => {
    vi.restoreAllMocks();
    sharedTokenCache.token = null;
    sharedTokenCache.expiresAt = 0;
});

describe("GET /azure/apps/:storeId/analytics", () => {
    it("returns 200 with analytics", async () => {
        mockMicrosoft();
        const res = await newApp().request(path, {}, env);

        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject({
            applicationId: "9NBLGGH4NNS1",
            totalInstalls: 5,
            topRegions: [{ market: "Indonesia", installCount: 5, percentage: 100 }],
        });
    });

    it("returns 400 for an invalid store id without calling Microsoft", async () => {
        const spy = mockMicrosoft();
        const res = await newApp().request("/azure/apps/short/analytics", {}, env);

        expect(res.status).toBe(400);
        expect(spy).not.toHaveBeenCalled();
    });

    it("returns 404 when Microsoft answers 404", async () => {
        mockMicrosoft(404);
        expect((await newApp().request(path, {}, env)).status).toBe(404);
    });

    it("returns 502 when Microsoft fails", async () => {
        mockMicrosoft(500);
        expect((await newApp().request(path, {}, env)).status).toBe(502);
    });

    it("returns 500 when Azure env is incomplete", async () => {
        const res = await newApp().request(path, {}, { ...env, CLIENT_SECRET: "" });
        expect(res.status).toBe(500);
    });

    it("serves the second request from cache and treats the id case-insensitively", async () => {
        const spy = mockMicrosoft();
        const app = newApp();

        const first = await app.request(path, {}, env);
        const calls = spy.mock.calls.length;
        const second = await app.request(path.toLowerCase(), {}, env);

        expect(first.headers.get("X-Cache")).toBe("MISS");
        expect(second.headers.get("X-Cache")).toBe("HIT");
        expect(spy.mock.calls.length).toBe(calls);
    });

    it("does not cache an upstream failure", async () => {
        const app = newApp();

        mockMicrosoft(500);
        expect((await app.request(path, {}, env)).status).toBe(502);

        vi.restoreAllMocks();
        mockMicrosoft();
        const recovered = await app.request(path, {}, env);
        expect(recovered.status).toBe(200);
        expect(recovered.headers.get("X-Cache")).toBe("MISS");
    });
});
