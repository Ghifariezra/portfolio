import { LinkedResourceController } from "@lib/http/resource.controller";
import { projectCreate, projectUpdate } from "./projects.schema";
import type { ProjectsService } from "./projects.service";

// Data live (stars, bahasa, README) tetap diambil dari GitHub lewat modul github,
// pakai field `github_repo` dari response ini sebagai kuncinya.
export class ProjectsController extends LinkedResourceController<ProjectsService> {
    constructor() {
        super({
            path: "projects",
            resolve: (c) => c.var.container.projects,
            schemas: { create: projectCreate, update: projectUpdate },
            slug: true,
            bullets: true,
        });
    }
}
