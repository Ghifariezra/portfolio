import { byName, bySort, flattenRelations, linkedSkillNames, orderedLinks, sortedBullets } from "@lib/db/row-shaper";
import { describe, expect, it } from "vitest";

describe("bySort", () => {
    it("orders ascending, with negative numbers first", () => {
        const rows = [{ sort_order: 2 }, { sort_order: -1 }, { sort_order: 1 }];
        expect(rows.sort(bySort).map((r) => r.sort_order)).toEqual([-1, 1, 2]);
    });

    it("treats a missing sort_order as 0 (boundary between negative and positive)", () => {
        const rows: { sort_order?: number }[] = [{ sort_order: 1 }, {}, { sort_order: -1 }];
        expect(rows.sort(bySort).map((r) => r.sort_order)).toEqual([-1, undefined, 1]);
    });

    it("treats null like a missing value", () => {
        const rows = [{ sort_order: 1 }, { sort_order: null }];
        expect(rows.sort(bySort)[0].sort_order).toBeNull();
    });

    it("keeps the original order for equal keys (stable)", () => {
        const rows = [
            { id: "a", sort_order: 1 },
            { id: "b", sort_order: 1 },
            { id: "c", sort_order: 1 },
        ];
        expect(rows.sort(bySort).map((r) => r.id)).toEqual(["a", "b", "c"]);
    });
});

describe("byName", () => {
    it("sorts alphabetically regardless of letter case", () => {
        const rows = [{ name: "banana" }, { name: "Apple" }, { name: "cherry" }];
        expect(rows.sort(byName).map((r) => r.name)).toEqual(["Apple", "banana", "cherry"]);
    });

    it("does not crash on a non-string name", () => {
        expect(() => [{ name: 10 }, { name: "a" }].sort(byName)).not.toThrow();
    });
});

describe("sortedBullets (partitions: null / empty / sorted / unsorted)", () => {
    it.each([[null], [undefined], [[]]])("returns [] for %j", (input) => {
        expect(sortedBullets(input as never)).toEqual([]);
    });

    it("returns only the content, ordered by sort_order", () => {
        const rows = [
            { content: "third", sort_order: 3 },
            { content: "first", sort_order: 1 },
            { content: "second", sort_order: 2 },
        ];
        expect(sortedBullets(rows)).toEqual(["first", "second", "third"]);
    });

    it("does not mutate the input array", () => {
        const rows = [
            { content: "b", sort_order: 2 },
            { content: "a", sort_order: 1 },
        ];
        sortedBullets(rows);
        expect(rows.map((r) => r.content)).toEqual(["b", "a"]);
    });
});

describe("orderedLinks", () => {
    it.each([[null], [undefined], [[]]])("returns [] for %j", (input) => {
        expect(orderedLinks(input as never, "skills")).toEqual([]);
    });

    it("orders by the junction sort_order and unwraps the nested key", () => {
        const links = [
            { sort_order: 2, skills: { name: "B" } },
            { sort_order: 1, skills: { name: "A" } },
        ];
        expect(orderedLinks(links, "skills")).toEqual([{ name: "A" }, { name: "B" }]);
    });

    it("drops links whose nested object is null (record deleted / hidden)", () => {
        const links = [
            { sort_order: 1, skills: null },
            { sort_order: 2, skills: { name: "B" } },
        ];
        expect(orderedLinks(links, "skills")).toEqual([{ name: "B" }]);
    });

    it("returns nothing when the key does not exist on any link", () => {
        expect(orderedLinks([{ sort_order: 1 }], "skills")).toEqual([]);
    });
});

describe("linkedSkillNames", () => {
    it.each([[null], [undefined], [[]]])("returns [] for %j", (input) => {
        expect(linkedSkillNames(input as never)).toEqual([]);
    });

    it("keeps the given order (no sorting) and skips links without a skill", () => {
        const links = [{ skills: { name: "Zeta" } }, { skills: null }, {}, { skills: { name: "Alpha" } }];
        expect(linkedSkillNames(links)).toEqual(["Zeta", "Alpha"]);
    });
});

describe("flattenRelations (decision table: which relation keys are configured)", () => {
    const row = {
        id: "1",
        experience_skills: [{ skills: { id: "s2", name: "Playwright" } }, { skills: { id: "s1", name: "Cypress" } }],
        experience_bullets: [
            { content: "second", sort_order: 2 },
            { content: "first", sort_order: 1 },
        ],
    };

    it("skills + bullets: flattens both and removes the raw relation keys", () => {
        const out = flattenRelations(row, { skills: "experience_skills", bullets: "experience_bullets" });

        expect(out.skills.map((s: { name: string }) => s.name)).toEqual(["Cypress", "Playwright"]);
        expect(out.bullets).toEqual(["first", "second"]);
        expect(out.experience_skills).toBeUndefined();
        expect(out.experience_bullets).toBeUndefined();
        expect(out.id).toBe("1");
    });

    it("skills only: leaves the bullets relation untouched", () => {
        const out = flattenRelations(row, { skills: "experience_skills" });

        expect(out.skills).toHaveLength(2);
        expect(out.bullets).toBeUndefined();
        expect(out.experience_bullets).toEqual(row.experience_bullets);
    });

    it("bullets only: leaves the skills relation untouched", () => {
        const out = flattenRelations(row, { bullets: "experience_bullets" });

        expect(out.bullets).toEqual(["first", "second"]);
        expect(out.skills).toBeUndefined();
        expect(out.experience_skills).toEqual(row.experience_skills);
    });

    it("no keys configured: returns an equal copy", () => {
        const out = flattenRelations(row, {});
        expect(out).toEqual(row);
        expect(out).not.toBe(row);
    });

    it.each([[null], [undefined]])("a %j relation becomes an empty list", (value) => {
        const out = flattenRelations(
            { id: "1", experience_skills: value, experience_bullets: value },
            { skills: "experience_skills", bullets: "experience_bullets" },
        );
        expect(out.skills).toEqual([]);
        expect(out.bullets).toEqual([]);
    });

    it("a relation key that is absent from the row becomes an empty list", () => {
        const out = flattenRelations({ id: "1" }, { skills: "experience_skills", bullets: "experience_bullets" });
        expect(out.skills).toEqual([]);
        expect(out.bullets).toEqual([]);
    });

    it("filters out links whose skill is null", () => {
        const out = flattenRelations(
            { id: "1", experience_skills: [{ skills: null }, { skills: { id: "s", name: "A" } }] },
            { skills: "experience_skills" },
        );
        expect(out.skills).toEqual([{ id: "s", name: "A" }]);
    });

    it("does not mutate the input row", () => {
        const input = structuredClone(row);
        flattenRelations(input, { skills: "experience_skills", bullets: "experience_bullets" });
        expect(input).toEqual(row);
    });
});
