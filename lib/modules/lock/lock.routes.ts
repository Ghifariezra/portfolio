import type { AppContext } from "@lib/core/context";
import { createFactory } from "hono/factory";
import { LockController } from "./lock.controller";

const factory = createFactory<AppContext>();
export const lockRoutes = factory.createApp();
const controller = new LockController();

lockRoutes.post("/lock", controller.lockContent);
lockRoutes.post("/unlock", controller.unlockContent);
