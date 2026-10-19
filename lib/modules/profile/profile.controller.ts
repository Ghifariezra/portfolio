import type { AppContext } from "@lib/core/context";
import type { Dto } from "@lib/core/crud.service";
import { publicCacheHeaders, requireAdmin } from "@lib/http/portfolio.middleware";
import type { RouteModule } from "@lib/http/route-module";
import { parseBody } from "@lib/http/validate";
import { Hono } from "hono";
import { profileUpdate } from "./profile.schema";

/** Profil single-row: tidak ada :id, jadi tidak memakai ResourceController. */
export class ProfileController implements RouteModule {
    readonly path = "profile";

    buildPublic(): Hono<AppContext> {
        const r = new Hono<AppContext>();
        r.use("*", publicCacheHeaders);
        r.get("/", async (c) => c.json({ data: await c.var.container.profile.get("public") }));
        return r;
    }

    buildAdmin(): Hono<AppContext> {
        const r = new Hono<AppContext>();
        r.use("*", requireAdmin);
        r.get("/", async (c) => c.json({ data: await c.var.container.profile.get("admin") }));
        r.patch("/", async (c) => {
            const patch = (await parseBody(c, profileUpdate)) as Dto;
            return c.json({ data: await c.var.container.profile.update(patch) });
        });
        return r;
    }
}
