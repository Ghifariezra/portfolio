import type { RawAppAcquisitionItem, StoreAnalytics, TopRegion } from "@lib/dto/azure.dto";
import type { AzureClient } from "./azure.client";

const ANALYTICS_YEARS = 5;

const toDate = (d: Date) => d.toISOString().split("T")[0];

export class AzureService {
    constructor(
        private readonly client: AzureClient,
        private readonly now: () => Date = () => new Date(),
    ) {}

    async getStoreAnalytics(applicationId: string): Promise<StoreAnalytics | null> {
        const end = this.now();
        const start = new Date(end);
        start.setUTCFullYear(end.getUTCFullYear() - ANALYTICS_YEARS);
        const range = { startDate: toDate(start), endDate: toDate(end) };

        const reports = await this.client.getAcquisitionReports(applicationId, range);
        if (!reports) return null;

        const totalInstalls = AzureService.sum(reports.timeline.Value);

        return {
            applicationId,
            range,
            totalInstalls,
            topRegions: AzureService.toTopRegions(reports.byMarket.Value, totalInstalls),
            dataFreshnessAt: reports.timeline.DataFreshnessTimestamp ?? null,
        };
    }

    private static sum(items?: RawAppAcquisitionItem[]): number {
        if (!Array.isArray(items)) return 0;
        return items.reduce((total, item) => total + (item.acquisitionQuantity || 0), 0);
    }

    private static toTopRegions(items: RawAppAcquisitionItem[] | undefined, total: number): TopRegion[] {
        if (!Array.isArray(items)) return [];

        const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
        const byCountry = new Map<string, number>();

        for (const item of items) {
            const market = AzureService.countryName(regionNames, item.market);
            byCountry.set(market, (byCountry.get(market) ?? 0) + (item.acquisitionQuantity || 0));
        }

        return Array.from(byCountry, ([market, installCount]) => ({
            market,
            installCount,
            percentage: total > 0 ? Math.round((installCount / total) * 100) : 0,
        })).sort((a, b) => b.installCount - a.installCount);
    }

    private static countryName(names: Intl.DisplayNames, code?: string): string {
        if (!code) return "Unknown";
        try {
            return names.of(code) ?? code;
        } catch {
            return code; // kode market bukan kode region valid
        }
    }
}
