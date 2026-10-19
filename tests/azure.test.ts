import type { FetchFn } from "@lib/core/fetch";
import { AzureApiError, AzureClient, type TokenCache } from "@lib/modules/azure/azure.client";
import { AzureService } from "@lib/modules/azure/azure.service";
import { describe, expect, it, vi } from "vitest";

const env = {
    TENANT_ID: "tenant",
    GRANT_TYPE: "client_credentials",
    CLIENT_ID: "cid",
    CLIENT_SECRET: "secret",
    RESOURCE: "https://manage.devcenter.microsoft.com",
};

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const tokenBody = (expiresIn = "3600") => ({ access_token: "tok", expires_in: expiresIn });

interface Options {
    tokenStatus?: number;
    analyticsStatus?: number;
    timeline?: unknown;
    byMarket?: unknown;
}

function build(opts: Options = {}, cache: TokenCache = { token: null, expiresAt: 0 }, now = () => 0) {
    const fetchFn = vi.fn<FetchFn>(async (input) => {
        const url = new URL(String(input));
        if (url.pathname.endsWith("/oauth2/token")) {
            return opts.tokenStatus ? new Response(null, { status: opts.tokenStatus }) : json(tokenBody());
        }
        if (opts.analyticsStatus) return new Response(null, { status: opts.analyticsStatus });
        return url.searchParams.get("groupby") === "market"
            ? json(opts.byMarket ?? { Value: [] })
            : json(opts.timeline ?? { Value: [] });
    });
    const client = new AzureClient(env, fetchFn, cache, now);
    return { fetchFn, client, service: new AzureService(client, () => new Date("2026-10-19T00:00:00Z")) };
}

const timeline = {
    Value: [
        { applicationId: "A", date: "2026-01-01", acquisitionQuantity: 60 },
        { applicationId: "A", date: "2026-01-02", acquisitionQuantity: 40 },
    ],
    DataFreshnessTimestamp: "2026-10-18T00:00:00Z",
};

const byMarket = {
    Value: [
        { applicationId: "A", market: "ID", acquisitionQuantity: 50 },
        { applicationId: "A", market: "US", acquisitionQuantity: 20 },
        { applicationId: "A", market: "ID", acquisitionQuantity: 20 },
        { applicationId: "A", market: "US", acquisitionQuantity: 10 },
    ],
};

describe("AzureService.getStoreAnalytics", () => {
    it("sums installs, merges regions by country name, and sorts by installs", async () => {
        const { service } = build({ timeline, byMarket });
        const r = await service.getStoreAnalytics("ABC123DEF456");

        expect(r?.totalInstalls).toBe(100);
        expect(r?.topRegions).toEqual([
            { market: "Indonesia", installCount: 70, percentage: 70 },
            { market: "United States", installCount: 30, percentage: 30 },
        ]);
        expect(r?.dataFreshnessAt).toBe("2026-10-18T00:00:00Z");
    });

    it("uses a 5 year window ending today", async () => {
        const { service } = build({ timeline, byMarket });
        const r = await service.getStoreAnalytics("ABC123DEF456");
        expect(r?.range).toEqual({ startDate: "2021-10-19", endDate: "2026-10-19" });
    });

    it("returns zeros, an empty list and null freshness when Microsoft sends no data", async () => {
        const { service } = build({ timeline: {}, byMarket: {} });
        const r = await service.getStoreAnalytics("ABC123DEF456");

        expect(r).toMatchObject({ totalInstalls: 0, topRegions: [], dataFreshnessAt: null });
    });

    it("keeps an unrecognised market code as-is and labels a missing one Unknown", async () => {
        const { service } = build({
            timeline,
            byMarket: {
                Value: [
                    { applicationId: "A", market: "ZZZZZZ", acquisitionQuantity: 1 },
                    { applicationId: "A", acquisitionQuantity: 2 },
                ],
            },
        });
        const r = await service.getStoreAnalytics("ABC123DEF456");
        expect(r?.topRegions.map((x) => x.market).sort()).toEqual(["Unknown", "ZZZZZZ"]);
    });

    it("returns null when Microsoft answers 404", async () => {
        const { service } = build({ analyticsStatus: 404 });
        expect(await service.getStoreAnalytics("ABC123DEF456")).toBeNull();
    });

    it("throws AzureApiError with the status on upstream errors", async () => {
        const { service } = build({ analyticsStatus: 500 });
        await expect(service.getStoreAnalytics("ABC123DEF456")).rejects.toMatchObject({
            name: "AzureApiError",
            status: 500,
        });
    });

    it("throws AzureApiError when the token request fails", async () => {
        const { service } = build({ tokenStatus: 401 });
        await expect(service.getStoreAnalytics("ABC123DEF456")).rejects.toBeInstanceOf(AzureApiError);
    });
});

describe("AzureClient requests", () => {
    it("sends a form-encoded token request to the tenant endpoint", async () => {
        const { client, fetchFn } = build();
        await client.getAccessToken();

        const [url, init] = fetchFn.mock.calls[0];
        expect(String(url)).toBe("https://login.microsoftonline.com/tenant/oauth2/token");
        expect((init?.headers as Record<string, string>)["Content-Type"]).toBe("application/x-www-form-urlencoded");
        expect(new URLSearchParams(String(init?.body)).get("client_secret")).toBe("secret");
    });

    it("fetches the token once and sends it as a bearer token to both analytics calls", async () => {
        const { client, fetchFn } = build();
        await client.getAcquisitionReports("ABC123DEF456", { startDate: "2021-10-19", endDate: "2026-10-19" });

        const urls = fetchFn.mock.calls.map(([u]) => new URL(String(u)));
        expect(urls.filter((u) => u.pathname.endsWith("/oauth2/token"))).toHaveLength(1);

        const analytics = fetchFn.mock.calls.filter(([u]) => String(u).includes("/appacquisitions"));
        expect(analytics).toHaveLength(2);
        for (const [, init] of analytics) {
            expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer tok");
        }
        expect(urls.some((u) => u.searchParams.get("groupby") === "market")).toBe(true);
    });

    it("reuses the cached token until 5 minutes before it expires", async () => {
        let t = 0;
        const cache: TokenCache = { token: null, expiresAt: 0 };
        const { client, fetchFn } = build({}, cache, () => t);

        await client.getAccessToken();
        t = (3600 - 301) * 1000;
        await client.getAccessToken();
        expect(fetchFn).toHaveBeenCalledTimes(1);

        t = (3600 - 300) * 1000;
        await client.getAccessToken();
        expect(fetchFn).toHaveBeenCalledTimes(2);
    });
});
