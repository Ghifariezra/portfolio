import type { Dto } from "@lib/core/crud.service";
import type { Scope } from "@lib/db/base.repository";
import type { Row } from "@lib/db/client";
import type { OwnerResolver } from "@lib/db/owner-resolver";
import type { ProfileRepository } from "./profile.repository";

export class ProfileService {
    constructor(
        private readonly repo: ProfileRepository,
        private readonly owner: OwnerResolver,
    ) {}

    async get(scope: Scope): Promise<Row> {
        return this.repo.findById(await this.owner.getProfileId(), scope);
    }

    async update(patch: Dto): Promise<Row> {
        return this.repo.update(await this.owner.getProfileId(), patch);
    }
}
