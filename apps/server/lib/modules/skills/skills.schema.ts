import { atLeastOne, sortOrder, text } from "@lib/validation/common";
import { z } from "zod";

export const SKILL_CATEGORIES = [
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
] as const;

const base = z.strictObject({
    name: text(100),
    category: z.enum(SKILL_CATEGORIES),
    sort_order: sortOrder,
    is_visible: z.boolean(),
});

export const skillCreate = base.partial().required({ name: true });
export const skillUpdate = atLeastOne(base.partial());
