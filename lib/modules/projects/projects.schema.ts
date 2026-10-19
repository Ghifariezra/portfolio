import { atLeastOne, httpUrl, monthDate, nullableText, repoName, sortOrder, text } from "@lib/validation/common";
import { rangeOrdered } from "@lib/validation/refinements";
import { z } from "zod";

export const PROJECT_STATUSES = ["in_progress", "completed", "archived"] as const;

const base = z.strictObject({
    slug: repoName,
    github_repo: repoName.nullable(),
    title: text(200),
    description: nullableText(),
    repo_url: httpUrl.nullable(),
    live_url: httpUrl.nullable(),
    image_url: httpUrl.nullable(),
    status: z.enum(PROJECT_STATUSES),
    featured: z.boolean(),
    is_visible: z.boolean(),
    sort_order: sortOrder,
    start_date: monthDate.nullable(),
    end_date: monthDate.nullable(),
});

const ordered = rangeOrdered("start_date", "end_date");
const orderedIssue = { path: ["end_date"], message: "end_date must not be before start_date" };

export const projectCreate = base.partial().required({ slug: true, title: true }).refine(ordered, orderedIssue);

export const projectUpdate = atLeastOne(base.partial().refine(ordered, orderedIssue));
