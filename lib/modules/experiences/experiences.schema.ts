import { atLeastOne, monthDate, nullableText, sortOrder, text } from "@lib/validation/common";
import { rangeOrdered } from "@lib/validation/refinements";
import { z } from "zod";

export const EMPLOYMENT_TYPES = ["full_time", "part_time", "internship", "freelance", "contract"] as const;

const base = z.strictObject({
    company: text(200),
    position: text(200),
    employment_type: z.enum(EMPLOYMENT_TYPES),
    location: nullableText(200),
    start_date: monthDate,
    end_date: monthDate.nullable(),
    summary: nullableText(),
    sort_order: sortOrder,
    is_visible: z.boolean(),
});

const ordered = rangeOrdered("start_date", "end_date");
const orderedIssue = { path: ["end_date"], message: "end_date must not be before start_date" };

export const experienceCreate = base
    .partial()
    .required({ company: true, position: true, start_date: true })
    .refine(ordered, orderedIssue);

export const experienceUpdate = atLeastOne(base.partial().refine(ordered, orderedIssue));
