import type { AppContext } from "@lib/core/context";
import { createFactory } from "hono/factory";
import { ResumeController } from "./resume.controller";

const factory = createFactory<AppContext>();
export const resumeRoutes = factory.createApp();
const controller = new ResumeController();

resumeRoutes.put("/skills", controller.upsertSkill);
resumeRoutes.delete("/skills/:id", controller.deleteSkill);

resumeRoutes.put("/certificates", controller.upsertCertificate);
resumeRoutes.delete("/certificates/:id", controller.deleteCertificate);
