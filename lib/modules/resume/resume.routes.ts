import type { AppContext } from "@lib/core/context";
import { cachedStatic } from "@lib/middleware/cached";
import { createFactory } from "hono/factory";
import { ResumeController } from "./resume.controller";

const factory = createFactory<AppContext>();
export const resumeRoutes = factory.createApp();
const controller = new ResumeController();

resumeRoutes.get("/:id", cachedStatic(), controller.getResume);
resumeRoutes.put("/skills", controller.upsertSkill);
resumeRoutes.delete("/skills/:id", controller.deleteSkill);

resumeRoutes.put("/certificates", controller.upsertCertificate);
resumeRoutes.delete("/certificates/:id", controller.deleteCertificate);
