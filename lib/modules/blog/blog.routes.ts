import type { AppContext } from "@lib/core/context";
import { createFactory } from "hono/factory";
import { BlogController } from "./blog.controller";

const factory = createFactory<AppContext>();
export const blogRoutes = factory.createApp();
const controller = new BlogController();

blogRoutes.put("/", controller.upsertBlog);
blogRoutes.delete("/:id", controller.deleteBlog);
blogRoutes.post("/assign-tags", controller.assignTags);
