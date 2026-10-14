import type { AppContext } from "@lib/core/context";
import {
	cachedDetail,
	cachedDetailNoQuery,
	cachedList,
	cachedStatic,
} from "@lib/middleware/cached";
import { createFactory } from "hono/factory";
import { PublicController } from "./public.controller";

const factory = createFactory<AppContext>();
export const publicRoutes = factory.createApp();
const controller = new PublicController();

// --- HOME ---
publicRoutes.get("/home", cachedList(), controller.getHome);

// --- PROJECTS ---
publicRoutes.get("/projects", cachedList(), controller.getProjects);
publicRoutes.get(
	"/projects/:slug",
	cachedDetail(),
	controller.getProjectBySlug,
);

// --- NOTES (BLOGS) ---
publicRoutes.get("/notes", cachedList(), controller.getNotes);
publicRoutes.get("/notes/:slug", cachedDetail(), controller.getNoteBySlug);

// --- APPS ANALYTICS (MICROSOFT STORE ANALYTICS) ---
publicRoutes.get("/apps", cachedList(), controller.getApps);

// --- GITHUB ---
publicRoutes.get(
	"/github/contributions",
	cachedDetailNoQuery(),
	controller.getGithubContributions,
);
publicRoutes.get(
	"/github/activity",
	cachedList(),
	controller.getGithubActivity,
);
publicRoutes.get(
	"/github/profile",
	cachedStatic(),
	controller.getGithubProfile,
);
