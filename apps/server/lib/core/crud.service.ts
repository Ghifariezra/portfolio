import type { BaseRepository, Filters, Scope } from "@lib/db/base.repository";
import type { Row } from "@lib/db/client";
import type { OwnerResolver } from "@lib/db/owner-resolver";

export type Dto = Record<string, unknown>;

/**
 * Service CRUD generik. Semua operasi otomatis di-scope ke profil pemilik,
 * jadi controller tidak pernah menyentuh profile_id.
 */
export class CrudService<R extends BaseRepository = BaseRepository> {
    constructor(
        protected readonly repo: R,
        protected readonly owner: OwnerResolver,
    ) {}

    async list(scope: Scope, filters: Filters = {}): Promise<Row[]> {
        return this.repo.list(await this.owner.getProfileId(), scope, filters);
    }

    async get(scope: Scope, id: string): Promise<Row> {
        return this.repo.getById(await this.owner.getProfileId(), scope, id);
    }

    async getBySlug(scope: Scope, slug: string): Promise<Row> {
        return this.repo.getBySlug(await this.owner.getProfileId(), scope, slug);
    }

    async create(dto: Dto): Promise<Row> {
        return this.repo.create(await this.owner.getProfileId(), dto);
    }

    async update(id: string, dto: Dto): Promise<Row> {
        return this.repo.update(await this.owner.getProfileId(), id, dto);
    }

    async remove(id: string): Promise<{ id: string }> {
        await this.repo.remove(await this.owner.getProfileId(), id);
        return { id };
    }
}
