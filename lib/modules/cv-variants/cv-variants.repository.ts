import { BaseRepository } from "@lib/db/base.repository";
import type { Row } from "@lib/db/client";
import { unwrap } from "@lib/db/pg-error";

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

export class CvVariantsRepository extends BaseRepository {
    protected readonly table = "cv_variants";
    protected readonly publicSelect = "*"; // tidak dipakai (tidak ada route publik untuk varian CV)
    protected readonly adminSelect = "*";
    protected readonly order = [{ column: "is_default", ascending: false }, { column: "name" }];
    protected override readonly filterColumns = ["locale"];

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
