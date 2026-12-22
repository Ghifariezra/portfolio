import { atLeastOne, idList, nullableText, text } from "@lib/validation/common";
import { z } from "zod";

export const CV_LOCALES = ["en", "id"] as const;

// is_default sengaja tidak ada: set lewat POST /:id/default (RPC atomik)
const base = z.strictObject({
    name: text(150),
    target_role: nullableText(150),
    summary: nullableText(),
    locale: z.enum(CV_LOCALES),
});

export const cvVariantCreate = base.partial().required({ name: true });
export const cvVariantUpdate = atLeastOne(base.partial());

/** Mengganti item varian; tiap key opsional, tapi minimal satu harus ada. Urutan array = urutan tampil. */
export const cvVariantItems = atLeastOne(
    z
        .strictObject({
            experience_ids: idList,
            education_ids: idList,
            certification_ids: idList,
            project_ids: idList,
            skill_ids: idList,
        })
        .partial(),
);
