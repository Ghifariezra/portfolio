import { CvDocumentBuilder } from "@lib/modules/cv-variants/cv-document.builder";
import { describe, expect, it } from "vitest";

const builder = new CvDocumentBuilder();

const profile = {
    full_name: "Ezra",
    headline: "Profile headline",
    summary: "Profile summary",
    email: "e@x.com",
    phone: "+62 812",
    city: "Jakarta",
    region: "DKI Jakarta",
    country: "Indonesia",
    linkedin_url: "https://linkedin.com/in/e",
    github_url: "https://github.com/e",
    website_url: "https://ezdev.xyz",
};

const emptyVariant = {
    id: "v1",
    name: "QA Intern",
    locale: "en",
    is_default: true,
    target_role: null,
    summary: null,
};

describe("CvDocumentBuilder.build: variant block", () => {
    it("exposes only id, name, locale and is_default", () => {
        const doc = builder.build({ ...emptyVariant, target_role: "QA", internal_note: "secret" }, profile);

        expect(doc.variant).toEqual({ id: "v1", name: "QA Intern", locale: "en", is_default: true });
    });
});

describe("CvDocumentBuilder.build: headline and summary fallback (decision table)", () => {
    it.each([
        ["a target role", "QA Engineer", "QA Engineer"],
        ["null", null, "Profile headline"],
        ["undefined", undefined, "Profile headline"],
        ["an empty string (only null/undefined fall back)", "", ""],
    ])("headline when target_role is %s", (_label, targetRole, expected) => {
        const doc = builder.build({ ...emptyVariant, target_role: targetRole }, profile);
        expect(doc.basics.headline).toBe(expected);
    });

    it.each([
        ["a variant summary", "Variant summary", "Variant summary"],
        ["null", null, "Profile summary"],
        ["undefined", undefined, "Profile summary"],
    ])("summary when the variant summary is %s", (_label, summary, expected) => {
        const doc = builder.build({ ...emptyVariant, summary }, profile);
        expect(doc.basics.summary).toBe(expected);
    });
});

describe("CvDocumentBuilder.build: basics.location (decision table: city x region x country)", () => {
    it.each([
        ["city, region and country", { city: "Jakarta", region: "DKI", country: "ID" }, "Jakarta, DKI, ID"],
        ["no region", { city: "Jakarta", region: null, country: "ID" }, "Jakarta, ID"],
        ["no city", { city: null, region: "DKI", country: "ID" }, "DKI, ID"],
        ["only the country", { city: null, region: null, country: "ID" }, "ID"],
        ["empty strings are skipped", { city: "", region: "", country: "ID" }, "ID"],
        ["nothing at all", { city: null, region: null, country: null }, ""],
    ])("%s", (_label, place, expected) => {
        const doc = builder.build(emptyVariant, { ...profile, ...place });
        expect(doc.basics.location).toBe(expected);
    });
});

describe("CvDocumentBuilder.build: basics", () => {
    it("copies the contact data from the profile", () => {
        const { basics } = builder.build(emptyVariant, profile);

        expect(basics).toMatchObject({
            full_name: "Ezra",
            email: "e@x.com",
            phone: "+62 812",
            linkedin_url: profile.linkedin_url,
            github_url: profile.github_url,
            website_url: profile.website_url,
        });
    });
});

describe("CvDocumentBuilder.build: empty variant (partition: no linked items)", () => {
    it.each([
        ["undefined junction tables", {}],
        [
            "null junction tables",
            {
                cv_variant_experiences: null,
                cv_variant_education: null,
                cv_variant_certifications: null,
                cv_variant_projects: null,
                cv_variant_skills: null,
            },
        ],
        [
            "empty junction tables",
            {
                cv_variant_experiences: [],
                cv_variant_education: [],
                cv_variant_certifications: [],
                cv_variant_projects: [],
                cv_variant_skills: [],
            },
        ],
    ])("returns empty sections for %s", (_label, junctions) => {
        const doc = builder.build({ ...emptyVariant, ...junctions }, profile);

        expect(doc.experiences).toEqual([]);
        expect(doc.education).toEqual([]);
        expect(doc.certifications).toEqual([]);
        expect(doc.projects).toEqual([]);
        expect(doc.skills).toEqual({});
    });
});

describe("CvDocumentBuilder.build: experiences", () => {
    const variant = {
        ...emptyVariant,
        cv_variant_experiences: [
            {
                sort_order: 2,
                experiences: {
                    id: "e2",
                    company: "Second Co",
                    position: "Tester",
                    secret_field: "must not leak",
                    experience_bullets: [],
                    experience_skills: [],
                },
            },
            {
                sort_order: 1,
                experiences: {
                    id: "e1",
                    company: "First Co",
                    position: "QA",
                    employment_type: "internship",
                    start_date: "2026-01-01",
                    end_date: null,
                    experience_bullets: [
                        { content: "second bullet", sort_order: 2 },
                        { content: "first bullet", sort_order: 1 },
                    ],
                    experience_skills: [{ skills: { name: "Postman", category: "testing" } }, { skills: null }],
                },
            },
        ],
    };

    it("orders items by the junction sort_order", () => {
        const doc = builder.build(variant, profile);
        expect((doc.experiences as Record<string, unknown>[]).map((e) => e.id)).toEqual(["e1", "e2"]);
    });

    it("orders bullets and flattens skill names (null skills are dropped)", () => {
        const [first] = builder.build(variant, profile).experiences;

        expect(first.bullets).toEqual(["first bullet", "second bullet"]);
        expect(first.skills).toEqual(["Postman"]);
    });

    it("only exposes whitelisted fields", () => {
        const doc = builder.build(variant, profile);
        const second = doc.experiences[1] as Record<string, unknown>;

        expect(second.company).toBe("Second Co");
        expect(second.secret_field).toBeUndefined();
        expect(second.experience_bullets).toBeUndefined();
    });

    it("an item without bullets or skills gets empty lists", () => {
        const [, second] = builder.build(variant, profile).experiences;

        expect(second.bullets).toEqual([]);
        expect(second.skills).toEqual([]);
    });

    it("skips a junction row whose experience was removed (null)", () => {
        const doc = builder.build(
            { ...emptyVariant, cv_variant_experiences: [{ sort_order: 1, experiences: null }] },
            profile,
        );
        expect(doc.experiences).toEqual([]);
    });
});

describe("CvDocumentBuilder.build: education and projects", () => {
    it("builds education with bullets and skills and keeps only education fields", () => {
        const doc = builder.build(
            {
                ...emptyVariant,
                cv_variant_education: [
                    {
                        sort_order: 1,
                        education: {
                            id: "ed1",
                            institution: "Univ",
                            program: "CS",
                            kind: "formal",
                            internal: "x",
                            education_bullets: [{ content: "GPA 3.9", sort_order: 1 }],
                            education_skills: [{ skills: { name: "Java", category: "language" } }],
                        },
                    },
                ],
            },
            profile,
        );

        expect(doc.education).toHaveLength(1);
        expect(doc.education[0]).toMatchObject({
            id: "ed1",
            institution: "Univ",
            bullets: ["GPA 3.9"],
            skills: ["Java"],
        });
        expect((doc.education[0] as Record<string, unknown>).internal).toBeUndefined();
    });

    it("builds projects ordered by sort_order with bullets and skills", () => {
        const doc = builder.build(
            {
                ...emptyVariant,
                cv_variant_projects: [
                    {
                        sort_order: 2,
                        projects: { id: "p2", slug: "b", title: "B", project_bullets: [], project_skills: [] },
                    },
                    {
                        sort_order: 1,
                        projects: {
                            id: "p1",
                            slug: "a",
                            title: "A",
                            project_bullets: [{ content: "did x", sort_order: 1 }],
                            project_skills: [{ skills: { name: "Vitest", category: "testing" } }],
                        },
                    },
                ],
            },
            profile,
        );

        expect((doc.projects as Record<string, unknown>[]).map((p) => p.id)).toEqual(["p1", "p2"]);
        expect(doc.projects[0]).toMatchObject({ bullets: ["did x"], skills: ["Vitest"] });
    });

    it("returns certifications ordered by sort_order without reshaping them", () => {
        const doc = builder.build(
            {
                ...emptyVariant,
                cv_variant_certifications: [
                    { sort_order: 2, certifications: { id: "c2", name: "Second" } },
                    { sort_order: 1, certifications: { id: "c1", name: "First" } },
                ],
            },
            profile,
        );

        expect(doc.certifications).toEqual([
            { id: "c1", name: "First" },
            { id: "c2", name: "Second" },
        ]);
    });
});

describe("CvDocumentBuilder.build: skills grouping", () => {
    it("groups skill names by category and keeps the junction order inside each group", () => {
        const doc = builder.build(
            {
                ...emptyVariant,
                cv_variant_skills: [
                    { sort_order: 3, skills: { name: "Postman", category: "testing" } },
                    { sort_order: 1, skills: { name: "TypeScript", category: "language" } },
                    { sort_order: 2, skills: { name: "Playwright", category: "testing" } },
                ],
            },
            profile,
        );

        expect(doc.skills).toEqual({
            language: ["TypeScript"],
            testing: ["Playwright", "Postman"],
        });
    });

    it("creates one group per distinct category", () => {
        const doc = builder.build(
            {
                ...emptyVariant,
                cv_variant_skills: [
                    { sort_order: 1, skills: { name: "A", category: "data" } },
                    { sort_order: 2, skills: { name: "B", category: "ai" } },
                    { sort_order: 3, skills: { name: "C", category: "devops" } },
                ],
            },
            profile,
        );

        expect(Object.keys(doc.skills).sort()).toEqual(["ai", "data", "devops"]);
    });
});

describe("CvDocumentBuilder.build: purity", () => {
    it("does not mutate its inputs", () => {
        const variant = structuredClone({
            ...emptyVariant,
            cv_variant_skills: [
                { sort_order: 2, skills: { name: "B", category: "x" } },
                { sort_order: 1, skills: { name: "A", category: "x" } },
            ],
        });
        const before = structuredClone(variant);

        builder.build(variant, profile);

        expect(variant).toEqual(before);
    });
});
