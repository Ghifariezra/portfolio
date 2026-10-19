import { createDb } from "@lib/db/client";
import { type OwnerCache, OwnerResolver, sharedOwnerCache } from "@lib/db/owner-resolver";
import { RelationRepository } from "@lib/db/relation.repository";
import type { PortfolioEnv } from "@lib/env";
import { AdminGuard } from "@lib/http/admin-guard";
import { AppsRepository } from "../apps/apps.repository";
import { AppsService } from "../apps/apps.service";
import { CertificationsRepository } from "../certifications/certifications.repository";
import { CertificationsService } from "../certifications/certifications.service";
import { CvVariantsRepository } from "../cv-variants/cv-variants.repository";
import { CvVariantsService } from "../cv-variants/cv-variants.service";
import { EducationRepository } from "../education/education.repository";
import { EducationService } from "../education/education.service";
import { ExperiencesRepository } from "../experiences/experiences.repository";
import { ExperiencesService } from "../experiences/experiences.service";
import { ProfileRepository } from "../profile/profile.repository";
import { ProfileService } from "../profile/profile.service";
import { ProjectsRepository } from "../projects/projects.repository";
import { ProjectsService } from "../projects/projects.service";
import { SkillsRepository } from "../skills/skills.repository";
import { SkillsService } from "../skills/skills.service";

/**
 * Composition root: satu-satunya tempat dependency dirakit.
 * Dibuat sekali per request; semua objek ringan (tanpa I/O di constructor).
 */
export class PortfolioContainer {
    readonly guard: AdminGuard;
    readonly profile: ProfileService;
    readonly skills: SkillsService;
    readonly certifications: CertificationsService;
    readonly experiences: ExperiencesService;
    readonly education: EducationService;
    readonly projects: ProjectsService;
    readonly apps: AppsService;
    readonly cvVariants: CvVariantsService;

    constructor(env: PortfolioEnv, ownerCache: OwnerCache = sharedOwnerCache) {
        const db = createDb(env);
        const owner = new OwnerResolver(db, ownerCache);
        const relations = new RelationRepository(db);
        const profileRepo = new ProfileRepository(db);

        this.guard = new AdminGuard(env.ADMIN_API_TOKEN);
        this.profile = new ProfileService(profileRepo, owner);
        this.skills = new SkillsService(new SkillsRepository(db), owner);
        this.certifications = new CertificationsService(new CertificationsRepository(db), owner);
        this.experiences = new ExperiencesService(new ExperiencesRepository(db), owner, relations);
        this.education = new EducationService(new EducationRepository(db), owner, relations);
        this.projects = new ProjectsService(new ProjectsRepository(db), owner, relations);
        this.apps = new AppsService(new AppsRepository(db), owner, relations);
        this.cvVariants = new CvVariantsService(new CvVariantsRepository(db), owner, relations, profileRepo);
    }
}
