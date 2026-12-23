import type { FetchFn } from "@lib/core/fetch";
import { AzureApiError, AzureClient, type TokenCache } from "@lib/modules/azure/azure.client";
import { AzureService } from "@lib/modules/azure/azure.service";
import { describe, expect, it, vi } from "vitest";

const baseEnv = {
    TENANT_ID: "tenant",
    GRANT_TYPE: "client_credentials",
    CLIENT_ID: "cid",
    CLIENT_SECRET: "secret",
    RESOURCE: "https://manage.devcenter.microsoft.com",
};

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

interface Options {
    tenant?: string;
    tokenStatus?: number;
    timelineStatus?: number;
    byMarketStatus?: number;
    timeline?: unknown;
    byMarket?: unknown;
    expiresIn?: string;
}

function build(
    opts: Options = {},
    cache: TokenCache = { token: null, expiresAt: 0 },
    now: () => number = () => 0,
    today = "2026-10-19T00:00:00Z",
) {
    const fetchFn = vi.fn<FetchFn>(async (input) => {
        const url = new URL(String(input));
        if (url.pathname.endsWith("/oauth2/token")) {
            return opts.tokenStatus
                ? new Response(null, { status: opts.tokenStatus })
                : json({ access_token: "tok", expires_in: opts.expiresIn ?? "3600" });
        }
        const isMarket = url.searchParams.get("groupby") === "market";
        const status = isMarket ? opts.byMarketStatus : opts.timelineStatus;
        if (status) return new Response(null, { status });
        return json(isMarket ? (opts.byMarket ?? { Value: [] }) : (opts.timeline ?? { Value: [] }));
    });
    const client = new AzureClient({ ...baseEnv, TENANT_ID: opts.tenant ?? baseEnv.TENANT_ID }, fetchFn, cache, now);
    return { fetchFn, client, cache, service: new AzureService(client, () => new Date(today)) };
}

const range = { startDate: "2021-10-19", endDate: "2026-10-19" };
const item = (market: string | undefined, acquisitionQuantity: number | undefined) => ({
    applicationId: "A",
    market,
    acquisitionQuantity,
});

describe("AzureService.getStoreAnalytics: totals and percentages", () => {
    it("rounds each region's share half-up on its own (shares may sum to more than 100)", async () => {
        const { service } = build({
            timeline: { Value: [{ applicationId: "A", acquisitionQuantity: 8 }] },
            byMarket: { Value: [item("ID", 1), item("US", 7)] },
        });
        const r = await service.getStoreAnalytics("ABC123DEF456");

        expect(r?.topRegions).toEqual([
            { market: "United States", installCount: 7, percentage: 88 },
            { market: "Indonesia", installCount: 1, percentage: 13 },
        ]);
    });

    it("reports 0% (never NaN or Infinity) when the total is 0", async () => {
        const { service } = build({
            timeline: { Value: [] },
            byMarket: { Value: [item("ID", 5)] },
        });
        const r = await service.getStoreAnalytics("ABC123DEF456");

        expect(r?.totalInstalls).toBe(0);
        expect(r?.topRegions).toEqual([{ market: "Indonesia", installCount: 5, percentage: 0 }]);
    });

    it("counts a missing or zero acquisitionQuantity as 0", async () => {
        const { service } = build({
            timeline: { Value: [item(undefined, undefined), item(undefined, 0), item(undefined, 4)] },
            byMarket: { Value: [item("ID", undefined), item("ID", 4)] },
        });
        const r = await service.getStoreAnalytics("ABC123DEF456");

        expect(r?.totalInstalls).toBe(4);
        expect(r?.topRegions).toEqual([{ market: "Indonesia", installCount: 4, percentage: 100 }]);
    });

    it.each([
        ["a string", "oops"],
        ["null", null],
        ["an object", {}],
    ])("treats a Value that is %s as no data", async (_label, value) => {
        const { service } = build({ timeline: { Value: value }, byMarket: { Value: value } });
        const r = await service.getStoreAnalytics("ABC123DEF456");

        expect(r).toMatchObject({ totalInstalls: 0, topRegions: [] });
    });

    it("echoes the application id it was asked for", async () => {
        const { service } = build();
        expect((await service.getStoreAnalytics("ABC123DEF456"))?.applicationId).toBe("ABC123DEF456");
    });
});

describe("AzureService.getStoreAnalytics: date window boundaries", () => {
    it.each([
        ["a normal day", "2026-10-19T00:00:00Z", "2021-10-19", "2026-10-19"],
        ["the first day of the year", "2026-01-01T00:00:00Z", "2021-01-01", "2026-01-01"],
        ["the last day of the year", "2026-12-31T23:59:59Z", "2021-12-31", "2026-12-31"],
        ["a leap day (no Feb 29 five years earlier)", "2028-02-29T12:00:00Z", "2023-03-01", "2028-02-29"],
    ])("%s", async (_label, today, startDate, endDate) => {
        const { service } = build({}, undefined, undefined, today);
        const r = await service.getStoreAnalytics("ABC123DEF456");

        expect(r?.range).toEqual({ startDate, endDate });
    });
});

describe("AzureClient.getAcquisitionReports", () => {
    it("returns null when either of the two reports is 404", async () => {
        expect(await build({ timelineStatus: 404 }).client.getAcquisitionReports("A", range)).toBeNull();
        expect(await build({ byMarketStatus: 404 }).client.getAcquisitionReports("A", range)).toBeNull();
    });

    it("returns both reports when both succeed", async () => {
        const { client } = build({ timeline: { Value: [item(undefined, 1)] }, byMarket: { Value: [item("ID", 1)] } });
        const reports = await client.getAcquisitionReports("A", range);

        expect(reports?.timeline.Value).toHaveLength(1);
        expect(reports?.byMarket.Value?.[0].market).toBe("ID");
    });

    it.each([
        ["timeline", { timelineStatus: 500 }],
        ["by-market", { byMarketStatus: 503 }],
    ])("throws AzureApiError when the %s report fails", async (_label, opts) => {
        const { client } = build(opts);
        await expect(client.getAcquisitionReports("A", range)).rejects.toBeInstanceOf(AzureApiError);
    });

    it("sends the application id and the date range as query parameters", async () => {
        const { client, fetchFn } = build();
        await client.getAcquisitionReports("ABC123DEF456", range);

        const urls = fetchFn.mock.calls
            .map(([u]) => new URL(String(u)))
            .filter((u) => u.pathname.includes("/appacquisitions"));
        expect(urls).toHaveLength(2);
        for (const url of urls) {
            expect(url.host).toBe("manage.devcenter.microsoft.com");
            expect(url.searchParams.get("applicationId")).toBe("ABC123DEF456");
            expect(url.searchParams.get("startDate")).toBe("2021-10-19");
            expect(url.searchParams.get("endDate")).toBe("2026-10-19");
        }
        expect(urls.filter((u) => u.searchParams.has("groupby"))).toHaveLength(1);
    });

    it("does not request analytics at all when the token request fails", async () => {
        const { client, fetchFn } = build({ tokenStatus: 401 });

        await expect(client.getAcquisitionReports("A", range)).rejects.toBeInstanceOf(AzureApiError);
        expect(fetchFn).toHaveBeenCalledTimes(1);
    });
});

describe("AzureClient.getAccessToken (state transition: no token -> token -> expired)", () => {
    it("S0 -> S1: stores the token and an expiry computed from expires_in (a string)", async () => {
        const cache: TokenCache = { token: null, expiresAt: 0 };
        const { client } = build({ expiresIn: "3600" }, cache, () => 1000);

        expect(await client.getAccessToken()).toBe("tok");
        expect(cache).toEqual({ token: "tok", expiresAt: 1000 + 3600 * 1000 });
    });

    it("a failed token request leaves the cache untouched", async () => {
        const cache: TokenCache = { token: null, expiresAt: 0 };
        const { client } = build({ tokenStatus: 401 }, cache);

        await expect(client.getAccessToken()).rejects.toMatchObject({ name: "AzureApiError", status: 401 });
        expect(cache).toEqual({ token: null, expiresAt: 0 });
    });

    it("recovers on the next call after a failed token request", async () => {
        const cache: TokenCache = { token: null, expiresAt: 0 };
        const failing = build({ tokenStatus: 500 }, cache);
        await expect(failing.client.getAccessToken()).rejects.toBeInstanceOf(AzureApiError);

        const working = build({}, cache);
        expect(await working.client.getAccessToken()).toBe("tok");
    });

    it("a token that is already inside the 5 minute refresh window is replaced", async () => {
        const cache: TokenCache = { token: "old", expiresAt: 4 * 60 * 1000 };
        const { client, fetchFn } = build({}, cache, () => 0);

        expect(await client.getAccessToken()).toBe("tok");
        expect(fetchFn).toHaveBeenCalledTimes(1);
    });

    it("a token with more than 5 minutes left is reused", async () => {
        const cache: TokenCache = { token: "old", expiresAt: 10 * 60 * 1000 };
        const { client, fetchFn } = build({}, cache, () => 0);

        expect(await client.getAccessToken()).toBe("old");
        expect(fetchFn).not.toHaveBeenCalled();
    });

    it("url-encodes the tenant id in the token endpoint", async () => {
        const { client, fetchFn } = build({ tenant: "a/b c" });
        await client.getAccessToken();

        expect(String(fetchFn.mock.calls[0][0])).toBe("https://login.microsoftonline.com/a%2Fb%20c/oauth2/token");
    });

    it("sends all four OAuth form fields", async () => {
        const { client, fetchFn } = build();
        await client.getAccessToken();

        const form = new URLSearchParams(String(fetchFn.mock.calls[0][1]?.body));
        expect(Object.fromEntries(form)).toEqual({
            grant_type: "client_credentials",
            client_id: "cid",
            client_secret: "secret",
            resource: "https://manage.devcenter.microsoft.com",
        });
    });
});
