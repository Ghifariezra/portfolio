import { CrudService } from "@lib/core/crud.service";
import type { Row } from "@lib/db/client";
import type { OwnerResolver } from "@lib/db/owner-resolver";
import type { RelationRepository } from "@lib/db/relation.repository";
import type { ProfileRepository } from "../profile/profile.repository";
import { CvDocumentBuilder } from "./cv-document.builder";
import type { CvVariantsRepository } from "./cv-variants.repository";

export const ITEM_LINKS = {
    experience_ids: { table: "cv_variant_experiences", other: "experience_id" },
    education_ids: { table: "cv_variant_education", other: "education_id" },
    certification_ids: { table: "cv_variant_certifications", other: "certification_id" },
    project_ids: { table: "cv_variant_projects", other: "project_id" },
    skill_ids: { table: "cv_variant_skills", other: "skill_id" },
} as const;

export type ItemKey = keyof typeof ITEM_LINKS;
export type VariantItems = Partial<Record<ItemKey, string[]>>;

export class CvVariantsService extends CrudService<CvVariantsRepository> {
    constructor(
        repo: CvVariantsRepository,
        owner: OwnerResolver,
        private readonly relations: RelationRepository,
        private readonly profiles: ProfileRepository,
        private readonly builder: CvDocumentBuilder = new CvDocumentBuilder(),
    ) {
        super(repo, owner);
    }

    /**
     * Tiap tabel diganti dalam transaksinya sendiri (satu RPC per tabel).
     * Kalau salah satu gagal, yang sebelumnya sudah tersimpan; cukup kirim ulang request.
     */
    async setItems(id: string, items: VariantItems) {
        await this.assertOwned(id);
        for (const key of Object.keys(ITEM_LINKS) as ItemKey[]) {
            const ids = items[key];
            if (!ids) continue;
            const link = ITEM_LINKS[key];
            await this.relations.replaceLinks(link.table, "variant_id", id, link.other, ids, true);
        }
        return this.resolve(id);
    }

    async setDefault(id: string): Promise<Row> {
        const profileId = await this.owner.getProfileId();
        await this.repo.getById(profileId, "admin", id);
        await this.relations.setDefaultCvVariant(id);
        return this.repo.getById(profileId, "admin", id);
    }

    async resolve(id: string) {
        const profileId = await this.owner.getProfileId();
        const [variant, profile] = await Promise.all([
            this.repo.findResolved(profileId, id),
            this.profiles.findById(profileId, "admin"),
        ]);
        return this.builder.build(variant, profile);
    }

    async resolveDefault() {
        const profileId = await this.owner.getProfileId();
        return this.resolve(await this.repo.findDefaultId(profileId));
    }

    /** Varian default untuk endpoint publik: nomor telepon dibuang. Hapus 2 baris destructuring kalau telepon memang boleh publik. */
    async resolveDefaultPublic() {
        const { basics, ...rest } = await this.resolveDefault();
        const { phone: _phone, ...publicBasics } = basics;
        return { ...rest, basics: publicBasics };
    }

    private async assertOwned(id: string): Promise<void> {
        await this.repo.getById(await this.owner.getProfileId(), "admin", id);
    }
}
