import { atLeastOne, httpUrl, monthDate, nullableText, sortOrder, text, uuid } from "@lib/validation/common";
import { rangeOrdered } from "@lib/validation/refinements";
import { z } from "zod";

const base = z.strictObject({
    education_id: uuid.nullable(),
    name: text(200),
    issuer: text(200),
    issued_date: monthDate.nullable(),
    expires_date: monthDate.nullable(),
    credential_id: nullableText(200),
    credential_url: httpUrl.nullable(),
    report_url: httpUrl.nullable(),
    summary: nullableText(),
    sort_order: sortOrder,
    is_visible: z.boolean(),
});

const ordered = rangeOrdered("issued_date", "expires_date");
const orderedIssue = { path: ["expires_date"], message: "expires_date must not be before issued_date" };

export const certificationCreate = base.partial().required({ name: true, issuer: true }).refine(ordered, orderedIssue);

export const certificationUpdate = atLeastOne(base.partial().refine(ordered, orderedIssue));
