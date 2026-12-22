import type { Db } from "@lib/db/client";
import { CvVariantsRepository } from "@lib/modules/cv-variants/cv-variants.repository";
import { describe, expect, it } from "vitest";

/** Db palsu: from().select().eq().eq().maybeSingle() mengembalikan baris yang diberikan. */
function fakeDb(row: Record<string, unknown>): Db {
    const chain: Record<string, unknown> = {};
    for (const m of ["select", "eq"]) chain[m] = () => chain;
    chain.maybeSingle = async () => ({ data: row, error: null });
    return { from: () => chain } as unknown as Db;
}

describe("CvVariantsRepository (respons admin)", () => {
    it("meratakan junction table menjadi *_ids terurut menurut sort_order", async () => {
        const repo = new CvVariantsRepository(
            fakeDb({
                id: "v1",
                name: "QA",
                cv_variant_experiences: [
                    { experience_id: "e2", sort_order: 2 },
                    { experience_id: "e1", sort_order: 1 },
                ],
                cv_variant_skills: [{ skill_id: "s1", sort_order: 1 }],
            }),
        );

        const row = await repo.getById("p1", "admin", "v1");

        expect(row.experience_ids).toEqual(["e1", "e2"]);
        expect(row.skill_ids).toEqual(["s1"]);
        expect(row.education_ids).toEqual([]);
        expect(row.certification_ids).toEqual([]);
        expect(row.project_ids).toEqual([]);
        expect(row.cv_variant_experiences).toBeUndefined();
    });
});
