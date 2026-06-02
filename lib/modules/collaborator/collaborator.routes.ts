import type { AppContext } from "@lib/core/context";
import { cachedList } from "@lib/middleware/cached";
import { createFactory } from "hono/factory";
import { CollaboratorController } from "./collaborator.controller";

const factory = createFactory<AppContext>();
export const collaboratorRoutes = factory.createApp();
const controller = new CollaboratorController();

collaboratorRoutes.get("/", cachedList(), controller.getCollaborators);
collaboratorRoutes.put("/", controller.upsertCollaborator);
collaboratorRoutes.delete("/:id", controller.deleteCollaborator);

collaboratorRoutes.put("/links", controller.upsertCollaboratorLink);
collaboratorRoutes.delete("/links/:id", controller.deleteCollaboratorLink);
