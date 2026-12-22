import { type ZodTypeAny, z } from "zod";

export const uuid = z.string().uuid();
export const idParam = z.object({ id: uuid });
export const slugParam = z.object({ slug: z.string().min(1).max(100) });

// "2026-08" atau "2026-08-17" -> selalu disimpan "2026-08-01" (konvensi schema).
export const monthDate = z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])(-\d{2})?$/, "Use YYYY-MM or YYYY-MM-DD")
    .transform((s) => `${s.slice(0, 7)}-01`);

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

// Hanya http(s) supaya URL tersimpan aman ditampilkan sebagai link.
export const httpUrl = z
    .string()
    .url()
    .max(2048)
    .refine((u) => /^https?:\/\//i.test(u), "Must start with http:// or https://");

export const repoName = z.string().regex(/^(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/, "Invalid repo/slug name");
export const sortOrder = z.number().int().min(-100000).max(100000);
export const text = (max = 5000) => z.string().trim().min(1).max(max);
export const nullableText = (max = 5000) => z.string().trim().max(max).nullable();

export const idList = z
    .array(uuid)
    .max(200)
    .transform((a) => [...new Set(a)]);
export const bulletList = z.array(text(1000)).max(50);

// PATCH harus mengubah minimal satu field.
export const atLeastOne = <T extends ZodTypeAny>(schema: T) =>
    schema.refine((v) => v && Object.values(v as object).some((x) => x !== undefined), {
        message: "Provide at least one field to update",
    });
