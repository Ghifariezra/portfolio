import { atLeastOne, httpUrl, isoDate, nullableText, sortOrder, text, uuid } from "@lib/validation/common";
import { z } from "zod";

export const APP_STATUSES = ["coming_soon", "published", "archived"] as const;

const storeId = z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{12}$/, "Must be 12 alphanumeric characters");

const base = z.strictObject({
    project_id: uuid.nullable(),
    slug: z
        .string()
        .max(100)
        .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, digits, and single hyphens"),
    name: text(150),
    description: nullableText(),
    status: z.enum(APP_STATUSES),
    microsoft_store_id: storeId.nullable(),
    store_url: httpUrl.nullable(),
    website_url: httpUrl.nullable(),
    icon_url: httpUrl.nullable(),
    released_at: isoDate.nullable(),
    is_visible: z.boolean(),
    sort_order: sortOrder,
});

type StatusFields = { status?: string; microsoft_store_id?: string | null };

// create: app "published" wajib punya Store ID (sama dengan constraint di database)
const publishedNeedsStoreId = (v: StatusFields) => v.status !== "published" || !!v.microsoft_store_id;

// update: hanya menolak kontradiksi yang terlihat di body; sisanya dijaga constraint database (422)
const notPublishedWithoutStoreId = (v: StatusFields) => !(v.status === "published" && v.microsoft_store_id === null);

const issue = { path: ["microsoft_store_id"], message: "A published app needs a microsoft_store_id" };

export const appCreate = base.partial().required({ slug: true, name: true }).refine(publishedNeedsStoreId, issue);

export const appUpdate = atLeastOne(base.partial().refine(notPublishedWithoutStoreId, issue));
