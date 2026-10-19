import { LinkedService } from "@lib/core/linked.service";
import type { OwnerResolver } from "@lib/db/owner-resolver";
import type { RelationRepository } from "@lib/db/relation.repository";
import type { ExperiencesRepository } from "./experiences.repository";

export class ExperiencesService extends LinkedService {
    constructor(repo: ExperiencesRepository, owner: OwnerResolver, relations: RelationRepository) {
        super(repo, owner, relations, {
            skills: { table: "experience_skills", ownerCol: "experience_id" },
            bullets: { table: "experience_bullets", ownerCol: "experience_id" },
        });
    }
}
