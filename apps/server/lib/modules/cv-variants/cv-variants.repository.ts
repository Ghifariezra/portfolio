import { BaseRepository } from "@lib/db/base.repository";
import type { Row } from "@lib/db/client";
import { unwrap } from "@lib/db/pg-error";
import { bySort } from "@lib/db/row-shaper";

const SELECT = `
  *,
  cv_variant_experiences(sort_order, experiences(
    id, company, position, employment_type, location, start_date, end_date, summary,
    experience_bullets(content, sort_order), experience_skills(skills(name, category)))),
  cv_variant_education(sort_order, education(
    id, institution, program, kind, location, start_date, end_date, grade, summary,
    education_bullets(content, sort_order), education_skills(skills(name, category)))),
  cv_variant_certifications(sort_order, certifications(
    id, name, issuer, issued_date, expires_date, credential_id, credential_url, summary)),
  cv_variant_projects(sort_order, projects(
    id, slug, title, github_repo, description, repo_url, live_url, start_date, end_date,
    project_bullets(content, sort_order), project_skills(skills(name, category)))),
  cv_variant_skills(sort_order, skills(name, category))
`;

/** Junction table varian -> nama field di respons admin (urutan array = sort_order). */
const ITEM_LINKS = [
    { rel: "cv_variant_experiences", key: "experience_ids", col: "experience_id" },
    { rel: "cv_variant_education", key: "education_ids", col: "education_id" },
    { rel: "cv_variant_certifications", key: "certification_ids", col: "certification_id" },
    { rel: "cv_variant_projects", key: "project_ids", col: "project_id" },
    { rel: "cv_variant_skills", key: "skill_ids", col: "skill_id" },
] as const;

export class CvVariantsRepository extends BaseRepository {
    protected readonly table = "cv_variants";
    protected readonly publicSelect = "*"; // tidak dipakai (tidak ada route publik untuk varian CV)
    // Admin ikut menerima id item terpilih, supaya form edit tahu apa yang sudah dipilih dan urutannya.
    protected readonly adminSelect = `*, ${ITEM_LINKS.map((l) => `${l.rel}(${l.col}, sort_order)`).join(", ")}`;
    protected readonly order = [{ column: "is_default", ascending: false }, { column: "name" }];
    protected override readonly filterColumns = ["locale"];

    /** cv_variant_experiences:[{experience_id, sort_order}] -> experience_ids:["..."] (terurut). */
    protected override transform(row: Row): Row {
        const out: Row = { ...row };
        for (const link of ITEM_LINKS) {
            const rows: Row[] = out[link.rel] ?? [];
            delete out[link.rel];
            out[link.key] = [...rows].sort(bySort).map((r) => r[link.col] as string);
        }
        return out;
    }

    /** Varian beserta seluruh item turunannya (mentah, belum dirapikan). */
    async findResolved(profileId: string, id: string): Promise<Row> {
        const res = await this.db
            .from(this.table)
            .select(SELECT)
            .eq("id", id)
            .eq("profile_id", profileId)
            .maybeSingle();
        return this.required(unwrap<Row | null>(res));
    }

    async findDefaultId(profileId: string): Promise<string> {
        const res = await this.db
            .from(this.table)
            .select("id")
            .eq("profile_id", profileId)
            .eq("is_default", true)
            .maybeSingle();
        return this.required(unwrap<Row | null>(res)).id as string;
    }
}
