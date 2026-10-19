import type { AppContext } from "@lib/core/context";
import { ResourceController } from "@lib/http/resource.controller";
import { parseBody, parseParams } from "@lib/http/validate";
import { idParam } from "@lib/validation/common";
import type { Hono } from "hono";
import { cvVariantCreate, cvVariantItems, cvVariantUpdate } from "./cv-variants.schema";
import type { CvVariantsService, VariantItems } from "./cv-variants.service";

// Sengaja hanya admin: hasil resolve berisi email dan nomor telepon.
// Kalau CV mau dirender (PDF), panggil dengan bearer token dari Worker sendiri.
export class CvVariantsController extends ResourceController<CvVariantsService> {
    constructor() {
        super({
            path: "cv-variants",
            resolve: (c) => c.var.container.cvVariants,
            schemas: { create: cvVariantCreate, update: cvVariantUpdate },
            publicRead: false,
        });
    }

    protected override registerAdminExtras(router: Hono<AppContext>): void {
        // PENTING: /default/resolved harus didaftarkan SEBELUM /:id/resolved.
        router.get("/default/resolved", async (c) => c.json({ data: await this.service(c).resolveDefault() }));

        router.get("/:id/resolved", async (c) => {
            const { id } = parseParams(c, idParam);
            return c.json({ data: await this.service(c).resolve(id) });
        });

        // body: { experience_ids?, education_ids?, certification_ids?, project_ids?, skill_ids? }
        router.put("/:id/items", async (c) => {
            const { id } = parseParams(c, idParam);
            const items = (await parseBody(c, cvVariantItems)) as VariantItems;
            return c.json({ data: await this.service(c).setItems(id, items) });
        });

        router.post("/:id/default", async (c) => {
            const { id } = parseParams(c, idParam);
            return c.json({ data: await this.service(c).setDefault(id) });
        });
    }
}
