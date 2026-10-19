import type { AppContext } from "@lib/core/context";
import { publicCacheHeaders } from "@lib/http/portfolio.middleware";
import { ResourceController } from "@lib/http/resource.controller";
import { parseBody, parseParams } from "@lib/http/validate";
import { idParam } from "@lib/validation/common";
import { Hono } from "hono";
import { cvVariantCreate, cvVariantItems, cvVariantUpdate } from "./cv-variants.schema";
import type { CvVariantsService, VariantItems } from "./cv-variants.service";

// CRUD varian CV hanya admin (hasil resolve penuh berisi email dan nomor telepon).
// Satu-satunya route publik: GET /public/cv-variants/default, yang membuang nomor telepon.
export class CvVariantsController extends ResourceController<CvVariantsService> {
    constructor() {
        super({
            path: "cv-variants",
            resolve: (c) => c.var.container.cvVariants,
            schemas: { create: cvVariantCreate, update: cvVariantUpdate },
            publicRead: false,
        });
    }

    // Menggantikan perilaku bawaan (publicRead: false => tanpa router publik) dengan satu route CV default.
    override buildPublic(): Hono<AppContext> {
        const r = new Hono<AppContext>();
        r.use("*", publicCacheHeaders);
        r.get("/default", async (c) => c.json({ data: await c.var.container.cvVariants.resolveDefaultPublic() }));
        return r;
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
