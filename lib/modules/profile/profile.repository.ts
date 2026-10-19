import type { Scope } from "@lib/db/base.repository";
import type { Db, Row } from "@lib/db/client";
import { unwrap } from "@lib/db/pg-error";

// email dan phone sengaja TIDAK ada di sini: endpoint publik tidak boleh membocorkan kontak.
// Kalau mau ditampilkan di website, tambahkan "email" ke daftar ini dengan sadar.
const PUBLIC_COLUMNS =
    "id, full_name, headline, summary, city, region, country, linkedin_url, github_url, website_url, avatar_url";

/** Profil dikunci lewat id (bukan profile_id), jadi tidak memakai BaseRepository. */
export class ProfileRepository {
    constructor(private readonly db: Db) {}

    async findById(profileId: string, scope: Scope): Promise<Row> {
        return unwrap<Row>(
            await this.db
                .from("profiles")
                .select(scope === "public" ? PUBLIC_COLUMNS : "*")
                .eq("id", profileId)
                .single(),
        );
    }

    async update(profileId: string, patch: Row): Promise<Row> {
        return unwrap<Row>(await this.db.from("profiles").update(patch).eq("id", profileId).select("*").single());
    }
}
