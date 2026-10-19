import type { AppContext } from "@lib/core/context";
import type { CrudService, Dto } from "@lib/core/crud.service";
import type { LinkedService } from "@lib/core/linked.service";
import { bulletList, idList, idParam, slugParam } from "@lib/validation/common";
import { type Context, Hono } from "hono";
import { type ZodType, z } from "zod";
import { publicCacheHeaders, requireAdmin } from "./portfolio.middleware";
import type { RouteModule } from "./route-module";
import { parseBody, parseParams } from "./validate";

export type Ctx = Context<AppContext>;

export interface ResourceConfig<S extends CrudService> {
    path: string;
    resolve: (c: Ctx) => S;
    schemas: { create: ZodType; update: ZodType };
    /** Publik: tambah GET /:slug. */
    slug?: boolean;
    /** false = tidak ada router publik (mis. cv-variants berisi email/telepon). */
    publicRead?: boolean;
}

/**
 * CRUD controller generik.
 *   publik : GET /, (GET /:slug)            -> hanya data is_visible = true
 *   admin  : GET /, GET /:id, POST, PATCH /:id, DELETE /:id
 * Subclass menambah route lewat registerAdminExtras().
 */
export class ResourceController<S extends CrudService = CrudService> implements RouteModule {
    readonly path: string;

    constructor(protected readonly config: ResourceConfig<S>) {
        this.path = config.path;
    }

    protected service(c: Ctx): S {
        return this.config.resolve(c);
    }

    buildPublic(): Hono<AppContext> | null {
        if (this.config.publicRead === false) return null;

        const r = new Hono<AppContext>();
        r.use("*", publicCacheHeaders);

        r.get("/", async (c) => c.json({ data: await this.service(c).list("public", c.req.query()) }));

        if (this.config.slug) {
            r.get("/:slug", async (c) => {
                const { slug } = parseParams(c, slugParam);
                return c.json({ data: await this.service(c).getBySlug("public", slug) });
            });
        }
        return r;
    }

    buildAdmin(): Hono<AppContext> {
        const r = new Hono<AppContext>();
        r.use("*", requireAdmin);

        // Route statis / spesifik didaftarkan sebelum "/:id".
        this.registerAdminExtras(r);

        r.get("/", async (c) => c.json({ data: await this.service(c).list("admin", c.req.query()) }));

        r.get("/:id", async (c) => {
            const { id } = parseParams(c, idParam);
            return c.json({ data: await this.service(c).get("admin", id) });
        });

        r.post("/", async (c) => {
            const dto = (await parseBody(c, this.config.schemas.create)) as Dto;
            return c.json({ data: await this.service(c).create(dto) }, 201);
        });

        r.patch("/:id", async (c) => {
            const { id } = parseParams(c, idParam);
            const dto = (await parseBody(c, this.config.schemas.update)) as Dto;
            return c.json({ data: await this.service(c).update(id, dto) });
        });

        r.delete("/:id", async (c) => {
            const { id } = parseParams(c, idParam);
            return c.json({ data: await this.service(c).remove(id) });
        });

        return r;
    }

    protected registerAdminExtras(_router: Hono<AppContext>): void {}
}

export interface LinkedResourceConfig<S extends LinkedService> extends ResourceConfig<S> {
    /** Tambah PUT /:id/bullets. PUT /:id/skills selalu ada. */
    bullets?: boolean;
}

const skillsBody = z.object({ skill_ids: idList });
const bulletsBody = z.object({ bullets: bulletList });

/** ResourceController + PUT /:id/skills dan (opsional) PUT /:id/bullets. */
export class LinkedResourceController<S extends LinkedService = LinkedService> extends ResourceController<S> {
    private readonly withBullets: boolean;

    constructor(config: LinkedResourceConfig<S>) {
        super(config);
        this.withBullets = config.bullets ?? false;
    }

    protected override registerAdminExtras(router: Hono<AppContext>): void {
        super.registerAdminExtras(router);

        // body: { "skill_ids": ["uuid", ...] }  (mengganti seluruh daftar skill)
        router.put("/:id/skills", async (c) => {
            const { id } = parseParams(c, idParam);
            const { skill_ids } = await parseBody(c, skillsBody);
            return c.json({ data: await this.service(c).replaceSkills(id, skill_ids) });
        });

        // body: { "bullets": ["teks", ...] }  (urutan array = urutan tampil)
        if (this.withBullets) {
            router.put("/:id/bullets", async (c) => {
                const { id } = parseParams(c, idParam);
                const { bullets } = await parseBody(c, bulletsBody);
                return c.json({ data: await this.service(c).replaceBullets(id, bullets) });
            });
        }
    }
}
