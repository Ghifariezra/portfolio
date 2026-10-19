import { LinkedResourceController } from "@lib/http/resource.controller";
import { appCreate, appUpdate } from "./apps.schema";
import type { AppsService } from "./apps.service";

// Angka install tetap live dari /azure/apps/:storeId/analytics (pakai microsoft_store_id).
export class AppsController extends LinkedResourceController<AppsService> {
    constructor() {
        super({
            path: "apps",
            resolve: (c) => c.var.container.apps,
            schemas: { create: appCreate, update: appUpdate },
            slug: true,
        });
    }
}
