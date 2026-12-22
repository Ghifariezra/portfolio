import { Fetch, type FetchFn } from "@lib/core/fetch";
import type { DateRange, OAuthTokenResponse, RawAcquisitionReports, RawAcquisitionsResponse } from "@lib/dto/azure.dto";
import type { AzureEnv } from "@lib/env";

const LOGIN_URL = "https://login.microsoftonline.com";
const ANALYTICS_URL = "https://manage.devcenter.microsoft.com/v1.0/my/analytics";
const TOKEN_REFRESH_SKEW_MS = 5 * 60 * 1000;

export class AzureApiError extends Error {
    constructor(
        readonly status: number,
        message: string,
    ) {
        super(message);
        this.name = "AzureApiError";
    }
}

export interface TokenCache {
    token: string | null;
    expiresAt: number;
}

/** Dipakai bersama antar request dalam satu isolate. Test membuat TokenCache sendiri. */
export const sharedTokenCache: TokenCache = { token: null, expiresAt: 0 };

export class AzureClient extends Fetch {
    constructor(
        private readonly env: AzureEnv,
        fetchFn?: FetchFn,
        private readonly tokenCache: TokenCache = sharedTokenCache,
        private readonly now: () => number = Date.now,
    ) {
        super(fetchFn);
    }

    async getAccessToken(): Promise<string> {
        const { token, expiresAt } = this.tokenCache;
        if (token && this.now() < expiresAt - TOKEN_REFRESH_SKEW_MS) return token;

        const { TENANT_ID, GRANT_TYPE, CLIENT_ID, CLIENT_SECRET, RESOURCE } = this.env;
        const res = await this.postForm(
            `${LOGIN_URL}/${encodeURIComponent(TENANT_ID)}/oauth2/token`,
            new URLSearchParams({
                grant_type: GRANT_TYPE,
                client_id: CLIENT_ID,
                client_secret: CLIENT_SECRET,
                resource: RESOURCE,
            }),
        );
        this.assertOk(res);

        const data = await this.json<OAuthTokenResponse>(res);
        this.tokenCache.token = data.access_token;
        this.tokenCache.expiresAt = this.now() + Number.parseInt(data.expires_in, 10) * 1000;
        return data.access_token;
    }

    /** Token diambil sekali, lalu timeline dan per-market diambil paralel. null = Microsoft menjawab 404. */
    async getAcquisitionReports(applicationId: string, range: DateRange): Promise<RawAcquisitionReports | null> {
        const token = await this.getAccessToken();
        const [timeline, byMarket] = await Promise.all([
            this.getAcquisitions(token, applicationId, range),
            this.getAcquisitions(token, applicationId, range, "market"),
        ]);
        return timeline && byMarket ? { timeline, byMarket } : null;
    }

    private async getAcquisitions(
        token: string,
        applicationId: string,
        { startDate, endDate }: DateRange,
        groupBy?: "market",
    ): Promise<RawAcquisitionsResponse | null> {
        const url = new URL(`${ANALYTICS_URL}/appacquisitions`);
        url.searchParams.set("applicationId", applicationId);
        url.searchParams.set("startDate", startDate);
        url.searchParams.set("endDate", endDate);
        if (groupBy) url.searchParams.set("groupby", groupBy);

        const res = await this.get(url, { Authorization: `Bearer ${token}`, Accept: "application/json" });
        if (res.status === 404) return null;
        this.assertOk(res);
        return this.json<RawAcquisitionsResponse>(res);
    }

    private assertOk(res: Response): void {
        if (!res.ok) throw new AzureApiError(res.status, `Azure API error ${res.status}`);
    }
}
