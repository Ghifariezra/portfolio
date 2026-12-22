import { appCreate, appUpdate } from "@lib/modules/apps/apps.schema";
import { certificationCreate, certificationUpdate } from "@lib/modules/certifications/certifications.schema";
import { cvVariantCreate, cvVariantItems, cvVariantUpdate } from "@lib/modules/cv-variants/cv-variants.schema";
import { educationCreate, educationUpdate } from "@lib/modules/education/education.schema";
import { experienceCreate, experienceUpdate } from "@lib/modules/experiences/experiences.schema";
import { profileUpdate } from "@lib/modules/profile/profile.schema";
import { projectCreate, projectUpdate } from "@lib/modules/projects/projects.schema";
import { skillCreate, skillUpdate } from "@lib/modules/skills/skills.schema";
import { describe, expect, it } from "vitest";
import type { ZodType } from "zod";

const ok = (schema: ZodType, value: unknown) => schema.safeParse(value).success;
const paths = (schema: ZodType, value: unknown) =>
    (schema.safeParse(value).error?.issues ?? []).map((i) => i.path.join("."));

describe("max length boundaries (BVA: max accepted, max + 1 rejected)", () => {
    const cases: [string, string, number, ZodType, object][] = [
        ["skillCreate", "name", 100, skillCreate, {}],
        ["experienceCreate", "company", 200, experienceCreate, { position: "P", start_date: "2026-01" }],
        ["experienceCreate", "position", 200, experienceCreate, { company: "C", start_date: "2026-01" }],
        ["educationCreate", "institution", 200, educationCreate, { program: "P", start_date: "2026-01" }],
        ["educationCreate", "program", 300, educationCreate, { institution: "I", start_date: "2026-01" }],
        ["educationCreate", "grade", 50, educationCreate, { institution: "I", program: "P", start_date: "2026-01" }],
        ["certificationCreate", "name", 200, certificationCreate, { issuer: "I" }],
        ["certificationCreate", "issuer", 200, certificationCreate, { name: "N" }],
        ["certificationCreate", "credential_id", 200, certificationCreate, { name: "N", issuer: "I" }],
        ["projectCreate", "title", 200, projectCreate, { slug: "demo" }],
        ["appCreate", "name", 150, appCreate, { slug: "demo" }],
        ["cvVariantCreate", "name", 150, cvVariantCreate, {}],
        ["cvVariantCreate", "target_role", 150, cvVariantCreate, { name: "N" }],
        ["profileUpdate", "full_name", 200, profileUpdate, {}],
        ["profileUpdate", "phone", 40, profileUpdate, {}],
        ["profileUpdate", "city", 100, profileUpdate, {}],
        ["profileUpdate", "country", 100, profileUpdate, {}],
    ];

    it.each(cases)("%s.%s accepts %i characters and rejects one more", (_label, field, max, schema, base) => {
        expect(ok(schema, { ...base, [field]: "a".repeat(max) })).toBe(true);
        expect(ok(schema, { ...base, [field]: "a".repeat(max + 1) })).toBe(false);
    });

    it("appCreate.slug accepts 100 characters and rejects 101", () => {
        expect(ok(appCreate, { slug: "a".repeat(100), name: "N" })).toBe(true);
        expect(ok(appCreate, { slug: "a".repeat(101), name: "N" })).toBe(false);
    });
});

describe("required fields on create (EP: each required key missing)", () => {
    it.each([
        ["skillCreate", skillCreate, {}, "name"],
        ["experienceCreate", experienceCreate, { company: "C", position: "P" }, "start_date"],
        ["experienceCreate", experienceCreate, { company: "C", start_date: "2026-01" }, "position"],
        ["educationCreate", educationCreate, { institution: "I", program: "P" }, "start_date"],
        ["educationCreate", educationCreate, { program: "P", start_date: "2026-01" }, "institution"],
        ["educationCreate", educationCreate, { institution: "I", start_date: "2026-01" }, "program"],
        ["certificationCreate", certificationCreate, { name: "N" }, "issuer"],
        ["projectCreate", projectCreate, { title: "T" }, "slug"],
        ["projectCreate", projectCreate, { slug: "demo" }, "title"],
        ["appCreate", appCreate, { name: "N" }, "slug"],
        ["appCreate", appCreate, { slug: "demo" }, "name"],
        ["cvVariantCreate", cvVariantCreate, {}, "name"],
    ] as const)("%s rejects a body that is missing its required field", (_label, schema, body, missing) => {
        expect(paths(schema, body)).toContain(missing);
    });
});

describe("educationCreate / educationUpdate", () => {
    const base = { institution: "I", program: "P", start_date: "2026-01" };

    it.each([
        ["formal", true],
        ["training", true],
        ["bootcamp", false],
        ["", false],
        [null, false],
    ])("kind %j -> %s", (kind, expected) => {
        expect(ok(educationCreate, { ...base, kind })).toBe(expected);
    });

    it("end_date null means still studying", () => {
        expect(ok(educationCreate, { ...base, end_date: null })).toBe(true);
    });

    it.each([
        ["2026-01", "2026-01", true],
        ["2026-01", "2025-12", false],
        ["2026-01", "2026-02", true],
    ])("update with start %s and end %s -> %s", (start_date, end_date, expected) => {
        expect(ok(educationUpdate, { start_date, end_date })).toBe(expected);
    });

    it("update rejects an empty body", () => {
        expect(ok(educationUpdate, {})).toBe(false);
    });

    it("rejects a protected key", () => {
        expect(ok(educationCreate, { ...base, profile_id: crypto.randomUUID() })).toBe(false);
    });
});

describe("experienceUpdate", () => {
    it("accepts an end date equal to the start date and rejects an earlier one", () => {
        expect(ok(experienceUpdate, { start_date: "2026-05", end_date: "2026-05" })).toBe(true);
        expect(paths(experienceUpdate, { start_date: "2026-05", end_date: "2026-04" })).toEqual(["end_date"]);
    });

    it("lets a lone end_date through (the database checks it against the stored start)", () => {
        expect(ok(experienceUpdate, { end_date: "2020-01" })).toBe(true);
    });

    it("is_visible must be a real boolean, not a string", () => {
        expect(ok(experienceUpdate, { is_visible: "true" })).toBe(false);
        expect(ok(experienceUpdate, { is_visible: true })).toBe(true);
    });
});

describe("certificationUpdate", () => {
    it("rejects an expiry before the issue date and rejects an empty body", () => {
        expect(paths(certificationUpdate, { issued_date: "2026-10", expires_date: "2026-09" })).toEqual([
            "expires_date",
        ]);
        expect(ok(certificationUpdate, {})).toBe(false);
    });

    it("accepts clearing the optional links with null", () => {
        expect(ok(certificationUpdate, { credential_url: null, education_id: null })).toBe(true);
    });

    it("rejects a non-uuid education_id", () => {
        expect(ok(certificationUpdate, { education_id: "abc" })).toBe(false);
    });
});

describe("projectUpdate", () => {
    it.each([
        ["in_progress", true],
        ["completed", true],
        ["archived", true],
        ["draft", false],
    ])("status %s -> %s", (status, expected) => {
        expect(ok(projectUpdate, { status })).toBe(expected);
    });

    it("rejects an end date before the start date", () => {
        expect(paths(projectUpdate, { start_date: "2026-05", end_date: "2026-04" })).toEqual(["end_date"]);
    });

    it("accepts a null end date", () => {
        expect(ok(projectUpdate, { start_date: "2026-05", end_date: null })).toBe(true);
    });

    it("featured must be a boolean", () => {
        expect(ok(projectUpdate, { featured: "yes" })).toBe(false);
        expect(ok(projectUpdate, { featured: false })).toBe(true);
    });

    it("rejects an image_url that is not http(s)", () => {
        expect(ok(projectUpdate, { image_url: "javascript:alert(1)" })).toBe(false);
        expect(ok(projectUpdate, { image_url: "https://cdn.example.com/a.png" })).toBe(true);
    });
});

describe("apps: status x microsoft_store_id (decision table for create)", () => {
    const STORE = "9NBLGGH4NNS1";

    it.each([
        ["published", STORE, true],
        ["published", null, false],
        ["published", undefined, false],
        ["coming_soon", null, true],
        ["coming_soon", STORE, true],
        ["archived", null, true],
        [undefined, null, true],
        [undefined, undefined, true],
    ])("status=%j store_id=%j -> %s", (status, microsoft_store_id, expected) => {
        expect(ok(appCreate, { slug: "my-app", name: "My App", status, microsoft_store_id })).toBe(expected);
    });

    it("rejects an unknown status", () => {
        expect(ok(appCreate, { slug: "my-app", name: "My App", status: "beta" })).toBe(false);
    });
});

describe("apps: status x microsoft_store_id (decision table for update)", () => {
    const STORE = "9NBLGGH4NNS1";

    it.each([
        ["published", null, false],
        ["published", undefined, true],
        ["published", STORE, true],
        ["archived", null, true],
        ["coming_soon", null, true],
        [undefined, null, true],
    ])("status=%j store_id=%j -> %s", (status, microsoft_store_id, expected) => {
        expect(ok(appUpdate, { status, microsoft_store_id })).toBe(expected);
    });

    it("rejects an empty body", () => {
        expect(ok(appUpdate, {})).toBe(false);
    });
});

describe("apps: Store ID format", () => {
    const make = (microsoft_store_id: string) => appCreate.safeParse({ slug: "a", name: "A", microsoft_store_id });

    it("trims and upper-cases before validating the 12 character rule", () => {
        const r = make("  9nblggh4nns1  ");
        expect(r.success && r.data.microsoft_store_id).toBe("9NBLGGH4NNS1");
    });

    it.each(["9NBLGGH4NNS!", "9NBLGGH4 NS1", "9NBLGGH4NNS_", ""])("rejects %j", (id) => {
        expect(make(id).success).toBe(false);
    });
});

describe("apps: URLs and dates", () => {
    const make = (extra: object) => appCreate.safeParse({ slug: "a", name: "A", ...extra }).success;

    it("only accepts http(s) for store_url, website_url and icon_url", () => {
        for (const field of ["store_url", "website_url", "icon_url"]) {
            expect(make({ [field]: "https://example.com" })).toBe(true);
            expect(make({ [field]: "javascript:alert(1)" })).toBe(false);
            expect(make({ [field]: null })).toBe(true);
        }
    });

    it("released_at needs YYYY-MM-DD", () => {
        expect(make({ released_at: "2026-10-19" })).toBe(true);
        expect(make({ released_at: "2026-10" })).toBe(false);
        expect(make({ released_at: null })).toBe(true);
    });
});

describe("skills", () => {
    it.each([
        "language",
        "framework",
        "testing",
        "practice",
        "database",
        "devops",
        "data",
        "ai",
        "design",
        "other",
    ])("accepts category %s", (category) => {
        expect(ok(skillCreate, { name: "X", category })).toBe(true);
    });

    it("rejects an empty or whitespace-only name", () => {
        expect(ok(skillCreate, { name: "" })).toBe(false);
        expect(ok(skillCreate, { name: "   " })).toBe(false);
    });

    it("update accepts a single valid field and rejects an invalid one", () => {
        expect(ok(skillUpdate, { sort_order: 5 })).toBe(true);
        expect(ok(skillUpdate, { sort_order: 100001 })).toBe(false);
    });
});

describe("cvVariantUpdate", () => {
    it("rejects an empty body and an unknown locale", () => {
        expect(ok(cvVariantUpdate, {})).toBe(false);
        expect(ok(cvVariantUpdate, { locale: "fr" })).toBe(false);
    });

    it.each(["en", "id"])("accepts locale %s", (locale) => {
        expect(ok(cvVariantUpdate, { locale })).toBe(true);
    });

    it("allows clearing target_role and summary with null", () => {
        expect(ok(cvVariantUpdate, { target_role: null, summary: null })).toBe(true);
    });

    it("never accepts is_default", () => {
        expect(ok(cvVariantUpdate, { is_default: true })).toBe(false);
    });
});

describe("cvVariantItems", () => {
    it("accepts an empty list for a key (clears that section) as long as the key is present", () => {
        expect(ok(cvVariantItems, { project_ids: [] })).toBe(true);
    });

    it("rejects unknown keys", () => {
        expect(ok(cvVariantItems, { experience_ids: [], extra: [] })).toBe(false);
    });

    it("accepts all five keys together", () => {
        const id = () => [crypto.randomUUID()];
        expect(
            ok(cvVariantItems, {
                experience_ids: id(),
                education_ids: id(),
                certification_ids: id(),
                project_ids: id(),
                skill_ids: id(),
            }),
        ).toBe(true);
    });
});

describe("profileUpdate", () => {
    it("accepts valid contact data", () => {
        expect(ok(profileUpdate, { email: "me@example.com", phone: "+62 812 3456", city: null })).toBe(true);
    });

    it.each(["", "plainaddress", "a@", "@b.com", "a b@c.com"])("rejects the email %j", (email) => {
        expect(ok(profileUpdate, { email })).toBe(false);
    });

    it("rejects an empty country but accepts a null city", () => {
        expect(ok(profileUpdate, { country: "" })).toBe(false);
        expect(ok(profileUpdate, { city: null })).toBe(true);
    });

    it.each(["linkedin_url", "github_url", "website_url", "avatar_url"])("%s must be http(s) or null", (field) => {
        expect(ok(profileUpdate, { [field]: "https://example.com" })).toBe(true);
        expect(ok(profileUpdate, { [field]: null })).toBe(true);
        expect(ok(profileUpdate, { [field]: "ftp://example.com" })).toBe(false);
    });
});
