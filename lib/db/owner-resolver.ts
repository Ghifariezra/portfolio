import { ServiceUnavailableError } from "@lib/core/errors";
import type { Db } from "./client";
import { unwrap } from "./pg-error";

export interface OwnerCache {
    profileId: string | null;
}

/** Dipakai bersama antar request dalam satu isolate. Test membuat OwnerCache sendiri. */
export const sharedOwnerCache: OwnerCache = { profileId: null };

/**
 * Portfolio ini single-profile: pemilik = profil tertua.
 * ID tidak pernah diminta dari client.
 */
export class OwnerResolver {
    constructor(
        private readonly db: Db,
        private readonly cache: OwnerCache = sharedOwnerCache,
    ) {}

    async getProfileId(): Promise<string> {
        if (this.cache.profileId) return this.cache.profileId;

        const rows = unwrap<{ id: string }[]>(await this.db.from("profiles").select("id").order("created_at").limit(1));
        if (!rows.length) throw new ServiceUnavailableError("Profile has not been seeded yet");

        this.cache.profileId = rows[0].id;
        return rows[0].id;
    }
}
