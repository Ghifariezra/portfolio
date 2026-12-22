import { LinkedResourceController } from "@lib/http/resource.controller";
import { educationCreate, educationUpdate } from "./education.schema";
import type { EducationService } from "./education.service";

export class EducationController extends LinkedResourceController<EducationService> {
    constructor() {
        super({
            path: "education",
            resolve: (c) => c.var.container.education,
            schemas: { create: educationCreate, update: educationUpdate },
            bullets: true,
        });
    }
}
