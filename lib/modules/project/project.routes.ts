import type { AppContext } from "@lib/core/context";
import { createFactory } from "hono/factory";
import { ProjectController } from "./project.controller";

const factory = createFactory<AppContext>();
export const projectRoutes = factory.createApp();
const controller = new ProjectController();

projectRoutes.put("/", controller.upsertProject);
projectRoutes.delete("/:id", controller.deleteProject);
projectRoutes.post("/assign-tags", controller.assignTags);
projectRoutes.post("/assign-collaborators", controller.assignCollaborators);
