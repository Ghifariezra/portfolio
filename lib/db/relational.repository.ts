import { BaseRepository } from "./base.repository";
import type { Row } from "./client";
import { flattenRelations, type RelationKeys } from "./row-shaper";

/** Repository untuk tabel dengan nested select skills dan/atau bullets. */
export abstract class RelationalRepository extends BaseRepository {
    /** Nama kolom relasi hasil nested select, mis. { skills: "experience_skills" }. */
    protected abstract readonly relationKeys: RelationKeys;

    protected override transform(row: Row): Row {
        return flattenRelations(row, this.relationKeys);
    }
}
