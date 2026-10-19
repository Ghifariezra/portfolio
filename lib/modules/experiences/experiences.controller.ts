import { LinkedResourceController } from "@lib/http/resource.controller";
import { experienceCreate, experienceUpdate } from "./experiences.schema";
import type { ExperiencesService } from "./experiences.service";

export class ExperiencesController extends LinkedResourceController<ExperiencesService> {
    constructor() {
        super({
            path: "experiences",
            resolve: (c) => c.var.container.experiences,
            schemas: { create: experienceCreate, update: experienceUpdate },
            bullets: true,
        });
    }
}
