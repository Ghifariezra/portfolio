import type { AppContext } from "@lib/core/context";
import { cachedDetail, cachedList } from "@lib/middleware/cached";
import { createFactory } from "hono/factory";
import { BlogController } from "./blog.controller";

const factory = createFactory<AppContext>();
export const blogRoutes = factory.createApp();
const controller = new BlogController();

blogRoutes.get("/", cachedList(), controller.getBlogs);
blogRoutes.get("/:id", cachedDetail(), controller.getBlogById);
blogRoutes.put("/", controller.upsertBlog);
blogRoutes.delete("/:id", controller.deleteBlog);
blogRoutes.post("/assign-tags", controller.assignTags);
blogRoutes.post("/upload-image", controller.uploadImage);
blogRoutes.post("/remove-image", controller.removeImage);
