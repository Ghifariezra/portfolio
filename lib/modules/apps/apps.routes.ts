import type { AppContext } from "@lib/core/context";
import { noStore } from "@lib/middleware/cached";
import { createFactory } from "hono/factory";
import { AppsController } from "./apps.controller";

const factory = createFactory<AppContext>();
export const appsRoutes = factory.createApp();
const controller = new AppsController();

appsRoutes.get("/", noStore(), controller.getApps);
appsRoutes.get("/:id", noStore(), controller.getAppById);
appsRoutes.put("/", controller.upsertApp);
appsRoutes.delete("/:id", controller.deleteApp);
appsRoutes.post("/assign-tags", controller.assignTags);
appsRoutes.post("/upload-image", controller.uploadImage);
appsRoutes.post("/remove-image", controller.removeImage);
