import type { AppContext } from "@lib/core/context";
import { createFactory } from "hono/factory";
import { ScheduleController } from "./schedule.controller";

const factory = createFactory<AppContext>();
export const scheduleRoutes = factory.createApp();
const controller = new ScheduleController();

scheduleRoutes.put("/", controller.upsertSchedule);
scheduleRoutes.delete("/:id", controller.deleteSchedule);
