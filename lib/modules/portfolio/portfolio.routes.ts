import type { AppContext } from "@lib/core/context";
import { adminNoStore, withContainer } from "@lib/http/portfolio.middleware";
import type { RouteModule } from "@lib/http/route-module";
import { Hono } from "hono";
import { AppsController } from "../apps/apps.controller";
import { CertificationsController } from "../certifications/certifications.controller";
import { CvVariantsController } from "../cv-variants/cv-variants.controller";
import { EducationController } from "../education/education.controller";
import { ExperiencesController } from "../experiences/experiences.controller";
import { ProfileController } from "../profile/profile.controller";
import { ProjectsController } from "../projects/projects.controller";
import { SkillsController } from "../skills/skills.controller";

/**
 * Merakit semua modul jadi satu router:
 *   /public/<path>  read-only, hanya is_visible = true
 *   /admin/<path>   bearer ADMIN_API_TOKEN, CRUD penuh termasuk yang tersembunyi
 * Mount di app dengan prefix /api/v1. Menambah modul baru = tambah satu baris di defaultModules().
 */
export class PortfolioRoutes {
    constructor(private readonly modules: readonly RouteModule[] = PortfolioRoutes.defaultModules()) {}

    static defaultModules(): RouteModule[] {
        return [
            new ProfileController(),
            new SkillsController(),
            new ProjectsController(),
            new AppsController(),
            new ExperiencesController(),
            new EducationController(),
            new CertificationsController(),
            new CvVariantsController(),
        ];
    }

    build(): Hono<AppContext> {
        const api = new Hono<AppContext>();
        // Dipasang di sub-app ini saja, jadi /projects dan /azure tidak ikut kena.
        // adminNoStore harus di depan withContainer, supaya 503 konfigurasi juga membawa no-store.
        api.use("/admin/*", adminNoStore);
        api.use("*", withContainer);

        for (const m of this.modules) {
            const pub = m.buildPublic();
            if (pub) api.route(`/public/${m.path}`, pub);

            const adm = m.buildAdmin();
            if (adm) api.route(`/admin/${m.path}`, adm);
        }
        return api;
    }
}

export const createPortfolioRoutes = (modules?: readonly RouteModule[]) => new PortfolioRoutes(modules).build();
