import { CrudService } from "@lib/core/crud.service";
import type { SkillsRepository } from "./skills.repository";

export class SkillsService extends CrudService<SkillsRepository> {}
