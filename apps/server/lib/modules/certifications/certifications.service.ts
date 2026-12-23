import { CrudService } from "@lib/core/crud.service";
import type { CertificationsRepository } from "./certifications.repository";

export class CertificationsService extends CrudService<CertificationsRepository> {}
