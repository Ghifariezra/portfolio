import type { AppContext } from "@lib/core/context";
import { createFactory } from "hono/factory";
import { PublicController } from "./public.controller";
import { cachedList, cachedDetail } from "@lib/middleware/cached";

const factory = createFactory<AppContext>();
export const publicRoutes = factory.createApp();
const controller = new PublicController();

// --- HOME ---
publicRoutes.get("/home", cachedList(), controller.getHome);

// --- PROJECTS ---
publicRoutes.get("/projects", cachedList(), controller.getProjects);
publicRoutes.get("/projects/:slug", cachedDetail(), controller.getProjectBySlug);

// --- NOTES (BLOGS) ---
publicRoutes.get("/notes", cachedList(), controller.getNotes);
publicRoutes.get("/notes/:slug", cachedDetail(), controller.getNoteBySlug);