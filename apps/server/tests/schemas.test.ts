import { appCreate, appUpdate } from "@lib/modules/apps/apps.schema";
import { certificationCreate } from "@lib/modules/certifications/certifications.schema";
import { cvVariantCreate, cvVariantItems } from "@lib/modules/cv-variants/cv-variants.schema";
import { experienceCreate, experienceUpdate } from "@lib/modules/experiences/experiences.schema";
import { profileUpdate } from "@lib/modules/profile/profile.schema";
import { projectCreate } from "@lib/modules/projects/projects.schema";
import { skillCreate, skillUpdate } from "@lib/modules/skills/skills.schema";
import { describe, expect, it } from "vitest";

type Result = { success: boolean; error?: { issues: { path: PropertyKey[] }[] } };

const failedPaths = (r: Result) => r.error?.issues.map((i) => i.path.join(".")) ?? [];
const uuids = (n: number) => Array.from({ length: n }, () => crypto.randomUUID());

describe("strict schemas", () => {
    it.each(["profile_id", "id", "created_at"])("skillCreate rejects the protected key %s", (key) => {
        expect(skillCreate.safeParse({ name: "Postman", [key]: "x" }).success).toBe(false);
    });

    it("rejects an unknown category and accepts a known one", () => {
        expect(skillCreate.safeParse({ name: "Postman", category: "frontend" }).success).toBe(false);
        expect(skillCreate.safeParse({ name: "Postman", category: "testing" }).success).toBe(true);
    });

    it("requires a name on create", () => {
        expect(skillCreate.safeParse({}).success).toBe(false);
    });

    it("rejects an empty PATCH body and accepts a single field", () => {
        expect(skillUpdate.safeParse({}).success).toBe(false);
        expect(experienceUpdate.safeParse({}).success).toBe(false);
        expect(skillUpdate.safeParse({ is_visible: false }).success).toBe(true);
    });
});

describe("month dates (experienceCreate)", () => {
    const withStart = (start_date: string) => experienceCreate.safeParse({ company: "A", position: "B", start_date });

    it.each(["2026-01", "2026-12"])("accepts the month boundary %s", (value) => {
        expect(withStart(value).success).toBe(true);
    });

    it.each(["2026-00", "2026-13", "26-08", "2026/08"])("rejects %s", (value) => {
        expect(withStart(value).success).toBe(false);
    });

    it("normalizes any day to the first of the month", () => {
        const r = withStart("2026-08-17");
        expect(r.success && r.data.start_date).toBe("2026-08-01");
    });

    it("accepts an end date equal to the start date and rejects an earlier one", () => {
        const make = (end_date: string) =>
            experienceCreate.safeParse({ company: "A", position: "B", start_date: "2026-08", end_date });

        expect(make("2026-08").success).toBe(true);

        const earlier = make("2026-07");
        expect(earlier.success).toBe(false);
        expect(failedPaths(earlier)).toEqual(["end_date"]);
    });

    it("treats a null end date as still running", () => {
        const r = experienceCreate.safeParse({ company: "A", position: "B", start_date: "2026-08", end_date: null });
        expect(r.success).toBe(true);
    });
});

describe("enums", () => {
    const withType = (employment_type: string) =>
        experienceCreate.safeParse({ company: "A", position: "B", start_date: "2026-08", employment_type });

    it.each(["full_time", "part_time", "internship", "freelance", "contract"])("accepts %s", (value) => {
        expect(withType(value).success).toBe(true);
    });

    it("rejects an unknown employment type", () => {
        expect(withType("volunteer").success).toBe(false);
    });
});

describe("certificationCreate", () => {
    const make = (extra: object) => certificationCreate.safeParse({ name: "ISTQB CTFL", issuer: "IDSTB", ...extra });

    it("rejects an expiry before the issue date", () => {
        const r = make({ issued_date: "2026-10", expires_date: "2026-09" });
        expect(failedPaths(r)).toEqual(["expires_date"]);
    });

    it("accepts both dates empty (certificate without an expiry)", () => {
        expect(make({ issued_date: null, expires_date: null }).success).toBe(true);
    });

    it.each(["javascript:alert(1)", "ftp://example.com", "not a url"])("rejects the credential url %s", (url) => {
        expect(make({ credential_url: url }).success).toBe(false);
    });
});

describe("projectCreate", () => {
    const make = (slug: string) => projectCreate.safeParse({ slug, title: "Demo" });

    it.each([".", "..", "a b", "a/b", ""])("rejects the slug %j", (slug) => {
        expect(make(slug).success).toBe(false);
    });

    it("accepts a repo-style slug and a manual project without a GitHub repo", () => {
        expect(make("qa-mini-bootcamp-digtal-skola").success).toBe(true);
        expect(projectCreate.safeParse({ slug: "demo", title: "Demo", github_repo: null }).success).toBe(true);
    });
});

describe("apps", () => {
    const make = (extra: object) => appCreate.safeParse({ slug: "my-app", name: "My App", ...extra });

    it.each(["My-App", "my_app", "-my-app", "my-app-", "my--app"])("rejects the slug %s", (slug) => {
        expect(make({ slug }).success).toBe(false);
    });

    it.each(["a", "my-app", "app-2"])("accepts the slug %s", (slug) => {
        expect(make({ slug }).success).toBe(true);
    });

    it("applies the Store ID length boundary: 11 rejected, 12 accepted, 13 rejected", () => {
        expect(make({ microsoft_store_id: "ABCDEFGHIJK" }).success).toBe(false);
        expect(make({ microsoft_store_id: "ABCDEFGHIJKL" }).success).toBe(true);
        expect(make({ microsoft_store_id: "ABCDEFGHIJKLM" }).success).toBe(false);
    });

    it("upper-cases the Store ID so lowercase input still matches the database rule", () => {
        const r = make({ microsoft_store_id: "9nblggh4nns1" });
        expect(r.success && r.data.microsoft_store_id).toBe("9NBLGGH4NNS1");
    });

    it("requires a Store ID for a published app but not for coming_soon", () => {
        const published = make({ status: "published" });
        expect(failedPaths(published)).toEqual(["microsoft_store_id"]);

        expect(make({ status: "published", microsoft_store_id: "9NBLGGH4NNS1" }).success).toBe(true);
        expect(make({ status: "coming_soon" }).success).toBe(true);
    });

    it("rejects publishing while clearing the Store ID, but leaves a bare status change to the database", () => {
        expect(appUpdate.safeParse({ status: "published", microsoft_store_id: null }).success).toBe(false);
        expect(appUpdate.safeParse({ status: "published" }).success).toBe(true);
    });
});

describe("profileUpdate", () => {
    it("rejects an empty body, an invalid email, and a non-http link", () => {
        expect(profileUpdate.safeParse({}).success).toBe(false);
        expect(profileUpdate.safeParse({ email: "not-an-email" }).success).toBe(false);
        expect(profileUpdate.safeParse({ website_url: "javascript:alert(1)" }).success).toBe(false);
    });

    it("accepts clearing the phone number and rejects changing the id", () => {
        expect(profileUpdate.safeParse({ phone: null }).success).toBe(true);
        expect(profileUpdate.safeParse({ id: crypto.randomUUID() }).success).toBe(false);
    });
});

describe("cv variants", () => {
    it("never accepts is_default (it has its own endpoint)", () => {
        expect(cvVariantCreate.safeParse({ name: "QA Intern", is_default: true }).success).toBe(false);
        expect(cvVariantCreate.safeParse({ name: "QA Intern", locale: "id" }).success).toBe(true);
        expect(cvVariantCreate.safeParse({ name: "QA Intern", locale: "fr" }).success).toBe(false);
    });

    it("de-duplicates ids and keeps the first-seen order", () => {
        const [a, b] = uuids(2);
        const r = cvVariantItems.safeParse({ experience_ids: [b, a, b] });
        expect(r.success && r.data.experience_ids).toEqual([b, a]);
    });

    it("rejects an empty body and non-uuid ids", () => {
        expect(cvVariantItems.safeParse({}).success).toBe(false);
        expect(cvVariantItems.safeParse({ skill_ids: ["abc"] }).success).toBe(false);
    });

    it("applies the id list boundary: 200 accepted, 201 rejected", () => {
        expect(cvVariantItems.safeParse({ skill_ids: uuids(200) }).success).toBe(true);
        expect(cvVariantItems.safeParse({ skill_ids: uuids(201) }).success).toBe(false);
    });
});
