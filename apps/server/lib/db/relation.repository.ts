import type { Db } from "./client";
import { unwrap } from "./pg-error";

/** Pembungkus RPC atomik dari 04_rpc.sql (satu panggilan = satu transaksi). */
export class RelationRepository {
    constructor(private readonly db: Db) {}

    async replaceLinks(
        table: string,
        ownerCol: string,
        ownerId: string,
        otherCol: string,
        otherIds: string[],
        ordered = false,
    ): Promise<void> {
        unwrap(
            await this.db.rpc("replace_links", {
                p_table: table,
                p_owner_col: ownerCol,
                p_owner_id: ownerId,
                p_other_col: otherCol,
                p_other_ids: otherIds,
                p_ordered: ordered,
            }),
        );
    }

    async replaceBullets(table: string, ownerCol: string, ownerId: string, contents: string[]): Promise<void> {
        unwrap(
            await this.db.rpc("replace_bullets", {
                p_table: table,
                p_owner_col: ownerCol,
                p_owner_id: ownerId,
                p_contents: contents,
            }),
        );
    }

    async setDefaultCvVariant(variantId: string): Promise<void> {
        unwrap(await this.db.rpc("set_default_cv_variant", { p_variant_id: variantId }));
    }
}
