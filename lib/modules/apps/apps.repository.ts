import { RelationalRepository } from "@lib/db/relational.repository";

const SKILLS = "app_skills(skills(id, name, category))";

export class AppsRepository extends RelationalRepository {
    protected readonly table = "apps";
    protected readonly publicSelect =
        `id, slug, name, description, status, microsoft_store_id, store_url, website_url, icon_url, released_at, sort_order, project:projects(slug, github_repo, title), ${SKILLS}`;
    protected readonly adminSelect = `*, project:projects(id, slug, title), ${SKILLS}`;
    protected readonly order = [{ column: "sort_order" }, { column: "name" }];
    protected override readonly filterColumns = ["status", "is_visible"];
    protected readonly relationKeys = { skills: "app_skills" };
}
