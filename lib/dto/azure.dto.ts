/** Respons token OAuth2 (Azure AD v1). Semua angka datang sebagai string. */
export interface OAuthTokenResponse {
    token_type: string;
    expires_in: string;
    ext_expires_in: string;
    expires_on: string;
    not_before: string;
    resource: string;
    access_token: string;
}

export interface RawAppAcquisitionItem {
    applicationId: string;
    date?: string;
    market?: string;
    acquisitionQuantity: number;
}

export interface RawAcquisitionsResponse {
    Value?: RawAppAcquisitionItem[];
    TotalCount?: number;
    DataFreshnessTimestamp?: string;
}

export interface DateRange {
    startDate: string;
    endDate: string;
}

export interface RawAcquisitionReports {
    timeline: RawAcquisitionsResponse;
    byMarket: RawAcquisitionsResponse;
}

export interface TopRegion {
    market: string;
    installCount: number;
    /** Persen bulat dari total install. */
    percentage: number;
}

export interface StoreAnalytics {
    applicationId: string;
    range: DateRange;
    totalInstalls: number;
    topRegions: TopRegion[];
    /** Dari Microsoft; null kalau Microsoft tidak mengirimnya. */
    dataFreshnessAt: string | null;
}
