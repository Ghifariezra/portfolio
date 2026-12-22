import type { Row } from "@lib/db/client";
import { linkedSkillNames, orderedLinks, sortedBullets } from "@lib/db/row-shaper";

const EXPERIENCE_FIELDS = [
    "id",
    "company",
    "position",
    "employment_type",
    "location",
    "start_date",
    "end_date",
    "summary",
] as const;
const EDUCATION_FIELDS = [
    "id",
    "institution",
    "program",
    "kind",
    "location",
    "start_date",
    "end_date",
    "grade",
    "summary",
] as const;
const PROJECT_FIELDS = [
    "id",
    "slug",
    "title",
    "github_repo",
    "description",
    "repo_url",
    "live_url",
    "start_date",
    "end_date",
] as const;

const pick = (row: Row, keys: readonly string[]): Row => Object.fromEntries(keys.map((k) => [k, row[k]]));

/** Menyusun satu varian CV menjadi data siap render (PDF / ATS). Murni, tanpa I/O. */
export class CvDocumentBuilder {
    build(variant: Row, profile: Row) {
        return {
            variant: {
                id: variant.id,
                name: variant.name,
                locale: variant.locale,
                is_default: variant.is_default,
            },
            basics: {
                full_name: profile.full_name,
                headline: variant.target_role ?? profile.headline,
                summary: variant.summary ?? profile.summary,
                email: profile.email,
                phone: profile.phone,
                location: [profile.city, profile.region, profile.country].filter(Boolean).join(", "),
                linkedin_url: profile.linkedin_url,
                github_url: profile.github_url,
                website_url: profile.website_url,
            },
            experiences: orderedLinks(variant.cv_variant_experiences, "experiences").map((e) => ({
                ...pick(e, EXPERIENCE_FIELDS),
                bullets: sortedBullets(e.experience_bullets),
                skills: linkedSkillNames(e.experience_skills),
            })),
            education: orderedLinks(variant.cv_variant_education, "education").map((e) => ({
                ...pick(e, EDUCATION_FIELDS),
                bullets: sortedBullets(e.education_bullets),
                skills: linkedSkillNames(e.education_skills),
            })),
            certifications: orderedLinks(variant.cv_variant_certifications, "certifications"),
            projects: orderedLinks(variant.cv_variant_projects, "projects").map((p) => ({
                ...pick(p, PROJECT_FIELDS),
                bullets: sortedBullets(p.project_bullets),
                skills: linkedSkillNames(p.project_skills),
            })),
            skills: this.groupSkills(orderedLinks(variant.cv_variant_skills, "skills")),
        };
    }

    private groupSkills(skills: Row[]): Record<string, string[]> {
        const byCategory: Record<string, string[]> = {};
        for (const s of skills) {
            const names = byCategory[s.category] ?? [];
            names.push(s.name);
            byCategory[s.category] = names;
        }
        return byCategory;
    }
}
