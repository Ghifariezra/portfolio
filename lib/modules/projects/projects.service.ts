import { LinkedService } from "@lib/core/linked.service";
import type { OwnerResolver } from "@lib/db/owner-resolver";
import type { RelationRepository } from "@lib/db/relation.repository";
import type { ProjectsRepository } from "./projects.repository";

export class ProjectsService extends LinkedService {
    constructor(repo: ProjectsRepository, owner: OwnerResolver, relations: RelationRepository) {
        super(repo, owner, relations, {
            skills: { table: "project_skills", ownerCol: "project_id" },
            bullets: { table: "project_bullets", ownerCol: "project_id" },
        });
    }
}
