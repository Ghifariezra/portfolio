import type { BaseRepository } from "@lib/db/base.repository";
import type { Row } from "@lib/db/client";
import type { OwnerResolver } from "@lib/db/owner-resolver";
import type { RelationRepository } from "@lib/db/relation.repository";
import { CrudService } from "./crud.service";

export interface LinkSpec {
    table: string;
    ownerCol: string;
}

export interface LinkedSpec {
    skills?: LinkSpec;
    bullets?: LinkSpec;
}

/** Service untuk entitas yang punya skills (junction table) dan/atau bullets. */
export class LinkedService extends CrudService {
    constructor(
        repo: BaseRepository,
        owner: OwnerResolver,
        protected readonly relations: RelationRepository,
        private readonly spec: LinkedSpec,
    ) {
        super(repo, owner);
    }

    /** Mengganti seluruh daftar skill (urutan tidak dipakai). */
    replaceSkills(id: string, skillIds: string[]): Promise<Row> {
        return this.mutate(id, "skills", (s) =>
            this.relations.replaceLinks(s.table, s.ownerCol, id, "skill_id", skillIds),
        );
    }

    /** Mengganti seluruh bullet (urutan array = urutan tampil). */
    replaceBullets(id: string, bullets: string[]): Promise<Row> {
        return this.mutate(id, "bullets", (s) => this.relations.replaceBullets(s.table, s.ownerCol, id, bullets));
    }

    private async mutate(id: string, kind: keyof LinkedSpec, action: (spec: LinkSpec) => Promise<void>): Promise<Row> {
        const spec = this.spec[kind];
        if (!spec) throw new Error(`Relation "${kind}" is not configured for this service`);

        const profileId = await this.owner.getProfileId();
        await this.repo.getById(profileId, "admin", id); // 404 kalau bukan milik owner
        await action(spec);
        return this.repo.getById(profileId, "admin", id);
    }
}
