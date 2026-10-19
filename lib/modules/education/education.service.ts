import { LinkedService } from "@lib/core/linked.service";
import type { OwnerResolver } from "@lib/db/owner-resolver";
import type { RelationRepository } from "@lib/db/relation.repository";
import type { EducationRepository } from "./education.repository";

export class EducationService extends LinkedService {
    constructor(repo: EducationRepository, owner: OwnerResolver, relations: RelationRepository) {
        super(repo, owner, relations, {
            skills: { table: "education_skills", ownerCol: "education_id" },
            bullets: { table: "education_bullets", ownerCol: "education_id" },
        });
    }
}
