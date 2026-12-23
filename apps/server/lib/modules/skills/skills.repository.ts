import { BaseRepository } from "@lib/db/base.repository";

export class SkillsRepository extends BaseRepository {
    protected readonly table = "skills";
    protected readonly publicSelect = "id, name, category, sort_order";
    protected readonly adminSelect = "*";
    protected readonly order = [{ column: "category" }, { column: "sort_order" }, { column: "name" }];
    protected override readonly filterColumns = ["category", "is_visible"];
}
