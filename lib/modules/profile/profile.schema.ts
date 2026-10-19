import { atLeastOne, httpUrl, nullableText, text } from "@lib/validation/common";
import { z } from "zod";

const base = z.strictObject({
    full_name: text(200),
    headline: nullableText(200),
    summary: nullableText(),
    email: z.email().max(254),
    phone: nullableText(40),
    city: nullableText(100),
    region: nullableText(100),
    country: text(100),
    linkedin_url: httpUrl.nullable(),
    github_url: httpUrl.nullable(),
    website_url: httpUrl.nullable(),
    avatar_url: httpUrl.nullable(),
});

export const profileUpdate = atLeastOne(base.partial());
