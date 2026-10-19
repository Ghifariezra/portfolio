import { LinkedService } from "@lib/core/linked.service";
import type { OwnerResolver } from "@lib/db/owner-resolver";
import type { RelationRepository } from "@lib/db/relation.repository";
import type { AppsRepository } from "./apps.repository";

export class AppsService extends LinkedService {
    constructor(repo: AppsRepository, owner: OwnerResolver, relations: RelationRepository) {
        super(repo, owner, relations, {
            skills: { table: "app_skills", ownerCol: "app_id" },
        });
    }
}
