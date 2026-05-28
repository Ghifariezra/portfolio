import type { AppContext } from "@lib/core/context";
import { BaseController } from "@lib/core/controller";
import { ok } from "@lib/core/response";
import type { Context } from "hono";
import { AnalyticsService } from "./analytics.service";

export class AnalyticsController extends BaseController {
    public getOverview = (c: Context<AppContext>) =>
        this.handle(c, async () => {
            const service = AnalyticsService.getInstance({
                db: c.get("db"),
                env: c.get("env"),
            });

            const data = await service.getOverviewAnalytics();

            return ok(c, data);
        });
}