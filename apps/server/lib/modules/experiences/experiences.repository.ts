import { RelationalRepository } from "@lib/db/relational.repository";

const NESTED = "experience_bullets(content, sort_order), experience_skills(skills(id, name, category))";

export class ExperiencesRepository extends RelationalRepository {
    protected readonly table = "experiences";
    protected readonly publicSelect =
        `id, company, position, employment_type, location, start_date, end_date, summary, sort_order, ${NESTED}`;
    protected readonly adminSelect = `*, ${NESTED}`;
    protected readonly order = [{ column: "sort_order" }, { column: "start_date", ascending: false }];
    protected override readonly filterColumns = ["employment_type", "is_visible"];
    protected readonly relationKeys = { skills: "experience_skills", bullets: "experience_bullets" };
}
