import { atLeastOne, monthDate, nullableText, sortOrder, text } from "@lib/validation/common";
import { rangeOrdered } from "@lib/validation/refinements";
import { z } from "zod";

export const EDUCATION_KINDS = ["formal", "training"] as const;

const base = z.strictObject({
    institution: text(200),
    program: text(300),
    kind: z.enum(EDUCATION_KINDS),
    location: nullableText(200),
    start_date: monthDate,
    end_date: monthDate.nullable(),
    grade: nullableText(50),
    summary: nullableText(),
    sort_order: sortOrder,
    is_visible: z.boolean(),
});

const ordered = rangeOrdered("start_date", "end_date");
const orderedIssue = { path: ["end_date"], message: "end_date must not be before start_date" };

export const educationCreate = base
    .partial()
    .required({ institution: true, program: true, start_date: true })
    .refine(ordered, orderedIssue);

export const educationUpdate = atLeastOne(base.partial().refine(ordered, orderedIssue));
