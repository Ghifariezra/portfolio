import { RelationalRepository } from "@lib/db/relational.repository";

const NESTED = "project_bullets(content, sort_order), project_skills(skills(id, name, category))";

export class ProjectsRepository extends RelationalRepository {
    protected readonly table = "projects";
    protected readonly publicSelect =
        `id, slug, github_repo, title, description, repo_url, live_url, image_url, status, featured, sort_order, start_date, end_date, ${NESTED}`;
    protected readonly adminSelect = `*, ${NESTED}`;
    protected readonly order = [{ column: "featured", ascending: false }, { column: "sort_order" }];
    protected override readonly filterColumns = ["status", "featured", "is_visible"];
    protected readonly relationKeys = { skills: "project_skills", bullets: "project_bullets" };
}
