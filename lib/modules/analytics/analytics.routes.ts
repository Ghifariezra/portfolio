import type { AppContext } from "@lib/core/context";
import { cachedShort } from "@lib/middleware/cached";
import { createFactory } from "hono/factory";
import { AnalyticsController } from "./analytics.controller";

const factory = createFactory<AppContext>();
export const analyticsRoutes = factory.createApp();
const controller = new AnalyticsController();

analyticsRoutes.get("/overview", cachedShort(), controller.getOverview);
