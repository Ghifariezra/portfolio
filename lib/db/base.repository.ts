/** biome-ignore-all lint/suspicious/noExplicitAny: query builder dirakit dinamis, supabase-js tanpa generated types tidak bisa menginfer */
import { NotFoundError } from "@lib/core/errors";
import type { Db, Row } from "./client";
import { unwrap } from "./pg-error";

export type Scope = "public" | "admin";
export type Filters = Record<string, string>;

export interface SortSpec {
    column: string;
    ascending?: boolean;
}

/**
 * Repository dasar untuk tabel yang punya kolom profile_id.
 * Subclass cukup mendeklarasikan tabel, kolom select, dan urutan.
 */
export abstract class BaseRepository {
    protected abstract readonly table: string;
    /** Kolom yang boleh dilihat publik (tanpa data sensitif / internal). */
    protected abstract readonly publicSelect: string;
    /** Biasanya "*" plus relasi. */
    protected abstract readonly adminSelect: string;
    protected abstract readonly order: readonly SortSpec[];
    /** Kolom yang boleh dipakai sebagai ?filter=. */
    protected readonly filterColumns: readonly string[] = [];

    constructor(protected readonly db: Db) {}

    /** Hook: ubah baris mentah dari DB menjadi bentuk API. */
    protected transform(row: Row): Row {
        return row;
    }

    async list(profileId: string, scope: Scope, filters: Filters = {}): Promise<Row[]> {
        let q = this.scoped(profileId, scope);

        const allowed = this.allowedFilters(scope);
        for (const [key, value] of Object.entries(filters)) {
            if (allowed.includes(key)) q = q.eq(key, value);
        }
        for (const o of this.order) q = q.order(o.column, { ascending: o.ascending ?? true });

        return unwrap<Row[]>(await q).map((r) => this.transform(r));
    }

    getById(profileId: string, scope: Scope, id: string): Promise<Row> {
        return this.findOne(profileId, scope, "id", id);
    }

    getBySlug(profileId: string, scope: Scope, slug: string): Promise<Row> {
        return this.findOne(profileId, scope, "slug", slug);
    }

    async create(profileId: string, body: Row): Promise<Row> {
        const res = await this.db
            .from(this.table)
            .insert({ ...body, profile_id: profileId })
            .select(this.adminSelect)
            .single();
        return this.transform(unwrap<Row>(res));
    }

    async update(profileId: string, id: string, patch: Row): Promise<Row> {
        const res = await this.db
            .from(this.table)
            .update(patch)
            .eq("id", id)
            .eq("profile_id", profileId)
            .select(this.adminSelect)
            .maybeSingle();
        return this.transform(this.required(unwrap<Row | null>(res)));
    }

    async remove(profileId: string, id: string): Promise<void> {
        const rows = unwrap<Row[]>(
            await this.db.from(this.table).delete().eq("id", id).eq("profile_id", profileId).select("id"),
        );
        if (!rows.length) throw new NotFoundError();
    }

    protected scoped(profileId: string, scope: Scope): any {
        const columns = scope === "public" ? this.publicSelect : this.adminSelect;
        let q: any = this.db.from(this.table).select(columns).eq("profile_id", profileId);
        if (scope === "public") q = q.eq("is_visible", true);
        return q;
    }

    protected required(row: Row | null): Row {
        if (!row) throw new NotFoundError();
        return row;
    }

    private async findOne(profileId: string, scope: Scope, column: string, value: string): Promise<Row> {
        const res = await this.scoped(profileId, scope).eq(column, value).maybeSingle();
        return this.transform(this.required(unwrap<Row | null>(res)));
    }

    /** Publik tidak boleh memfilter is_visible (sudah dipaksa true). */
    private allowedFilters(scope: Scope): readonly string[] {
        return scope === "public" ? this.filterColumns.filter((c) => c !== "is_visible") : this.filterColumns;
    }
}
