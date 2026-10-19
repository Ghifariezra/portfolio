import { ResourceController } from "@lib/http/resource.controller";
import { certificationCreate, certificationUpdate } from "./certifications.schema";
import type { CertificationsService } from "./certifications.service";

export class CertificationsController extends ResourceController<CertificationsService> {
    constructor() {
        super({
            path: "certifications",
            resolve: (c) => c.var.container.certifications,
            schemas: { create: certificationCreate, update: certificationUpdate },
        });
    }
}
