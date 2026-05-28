import { BaseService, type ServiceContext } from "@lib/core/service";
import type { AnalyticsOverviewResponse, DashboardAnalytics, RecentActivity } from "@lib/shared/types";

export class AnalyticsService extends BaseService {
    private static instance: AnalyticsService;

    private constructor(ctx: ServiceContext) {
        super(ctx);
    }

    public static getInstance(ctx: ServiceContext): AnalyticsService {
        if (!AnalyticsService.instance) {
            AnalyticsService.instance = new AnalyticsService(ctx);
        }
        return AnalyticsService.instance;
    }

    public async getOverviewAnalytics(): Promise<AnalyticsOverviewResponse> {
        // 1. Ambil 1 baris metrics dari vw_dashboard_analytics
        const { data: metrics, error: metricsError } = await this.db
            .schema("portfolio")
            .from("vw_dashboard_analytics")
            .select("*")
            .single();

        if (metricsError) {
            this.unwrap(null, metricsError);
        }

        // 2. Ambil list dari vw_recent_activities
        const { data: recentActivities, error: activitiesError } = await this.db
            .schema("portfolio")
            .from("vw_recent_activities")
            .select("*");

        if (activitiesError) {
            this.unwrap(null, activitiesError);
        }

        return {
            metrics: metrics as DashboardAnalytics,
            recentActivities: recentActivities as RecentActivity[],
        };
    }
}