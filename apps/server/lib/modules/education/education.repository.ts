import { RelationalRepository } from "@lib/db/relational.repository";

const NESTED = "education_bullets(content, sort_order), education_skills(skills(id, name, category))";

export class EducationRepository extends RelationalRepository {
    protected readonly table = "education";
    protected readonly publicSelect =
        `id, institution, program, kind, location, start_date, end_date, grade, summary, sort_order, ${NESTED}`;
    protected readonly adminSelect = `*, ${NESTED}`;
    protected readonly order = [{ column: "sort_order" }, { column: "start_date", ascending: false }];
    protected override readonly filterColumns = ["kind", "is_visible"];
    protected readonly relationKeys = { skills: "education_skills", bullets: "education_bullets" };
}
