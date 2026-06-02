import type { AppContext } from "@lib/core/context";
import { cachedList } from "@lib/middleware/cached";
import { createFactory } from "hono/factory";
import { TaxonomyController } from "./taxonomy.controller";

const factory = createFactory<AppContext>();
export const taxonomyRoutes = factory.createApp();
const controller = new TaxonomyController();

// Tags
taxonomyRoutes.get("/tags", cachedList(), controller.getAllTags);
taxonomyRoutes.put("/tags", controller.upsertTag);
taxonomyRoutes.delete("/tags/:id", controller.deleteTag);

// Categories
taxonomyRoutes.get("/categories", cachedList(), controller.getAllCategories);
taxonomyRoutes.put("/categories", controller.upsertCategory);
taxonomyRoutes.delete("/categories/:id", controller.deleteCategory);
