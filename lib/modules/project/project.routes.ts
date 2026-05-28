import type { AppContext } from "@lib/core/context";
import { createFactory } from "hono/factory";
import { ProjectController } from "./project.controller";
import { cachedDetail, cachedList } from "@lib/middleware/cached";

const factory = createFactory<AppContext>();
export const projectRoutes = factory.createApp();
const controller = new ProjectController();

projectRoutes.get("/", cachedList(), controller.getProjects);
projectRoutes.get("/:id", cachedDetail(), controller.getProjectById);
projectRoutes.put("/", controller.upsertProject);
projectRoutes.delete("/:id", controller.deleteProject);
projectRoutes.post("/assign-tags", controller.assignTags);
projectRoutes.post("/assign-collaborators", controller.assignCollaborators);
projectRoutes.post("/upload-image", controller.uploadImage);
projectRoutes.post("/remove-image", controller.removeImage);