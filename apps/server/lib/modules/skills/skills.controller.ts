import { ResourceController } from "@lib/http/resource.controller";
import { skillCreate, skillUpdate } from "./skills.schema";
import type { SkillsService } from "./skills.service";

export class SkillsController extends ResourceController<SkillsService> {
    constructor() {
        super({
            path: "skills",
            resolve: (c) => c.var.container.skills,
            schemas: { create: skillCreate, update: skillUpdate },
        });
    }
}
