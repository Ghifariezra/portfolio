import type { AppContext } from "@lib/core/context";
import { authenticate } from "@lib/middleware/auth";
// Middlewares
import { bootstrap } from "@lib/middleware/bootstrap";
import { purgeOnWrite } from "@lib/middleware/cached";
import { corsMiddleware } from "@lib/middleware/cors";
import { analyticsRoutes } from "@lib/modules/analytics/analytics.routes";
import { appsRoutes } from "@lib/modules/apps/apps.routes";
// import { cachedList, cachedDetail, cachedStatic } from "@lib/middleware/cached";

import { batchJobRoutes } from "@lib/modules/batch_job/batch_job.routes";
import { blogRoutes } from "@lib/modules/blog/blog.routes";
import { collaboratorRoutes } from "@lib/modules/collaborator/collaborator.routes";
import { lockRoutes } from "@lib/modules/lock/lock.routes";
import { messageRoutes } from "@lib/modules/message/message.routes";
import { projectRoutes } from "@lib/modules/project/project.routes";
import { publicRoutes } from "@lib/modules/public/public.routes";
import { resumeRoutes } from "@lib/modules/resume/resume.routes";
import { scheduleRoutes } from "@lib/modules/schedule/schedule.routes";
import { taxonomyRoutes } from "@lib/modules/taxonomy/taxonomy.routes";

// Routes
import { userRoutes } from "@lib/modules/user/user.routes";
import { Hono } from "hono";
import { logger } from "hono/logger";
import { prettyJSON } from "hono/pretty-json";
import { secureHeaders } from "hono/secure-headers";

const app = new Hono<AppContext>();

// ─── Global Middlewares ───────────────────────────────────────────────────────
app.use("*", secureHeaders());
app.use("*", logger());
app.use("*", prettyJSON({ space: 2, force: true }));
app.use("*", bootstrap);
app.use("*", corsMiddleware);

// ─── Security / Auth Gate ─────────────────────────────────────────────────────
app.use("/api/v1/*", async (c, next) => {
	const path = c.req.path;
	const method = c.req.method;

	// Public bypass condition:
	// 1. `/api/v1/user/login` - Form login
	// 2. `/api/v1/messages` dengan PUT - Form kontak dari portofolio tamu
	// 3. `/api/v1/public/home` - Endpoint publik untuk halaman utama
	// 4. Semua request berbentuk GET dianggap aman & diarahkan menjadi read-only endpoint (di sisi masa depan)
	if (
		path === "/api/v1/user/login" ||
		(path === "/api/v1/messages" && method === "PUT") ||
		path.startsWith("/api/v1/public/") ||
		method === "GET"
	) {
		return next();
	}

	// Sisa HTTP methods (PUT, DELETE, POST) di endpoint lain semuanya terproteksi
	return authenticate(c, next);
});

// ─── Purge cache publik setelah konten berubah ────────────────────────────────
// Sengaja TIDAK termasuk: /messages (PUT guest tanpa auth, bisa dipakai spam purge), /locks.
// /user hanya untuk PUT (edit profil), lihat app.on di bawah.
const CONTENT_PATHS = [
	"projects",
	"blogs",
	"schedules",
	"taxonomies",
	"resume",
	"apps",
	"collaborators",
	"batch-jobs",
];
for (const p of CONTENT_PATHS) {
	app.use(`/api/v1/${p}/*`, purgeOnWrite());
}

app.on("PUT", "/api/v1/user/*", purgeOnWrite());

// ─── API Routes Container ─────────────────────────────────────────────────────
const api = new Hono<AppContext>();

api.route("/user", userRoutes);
api.route("/projects", projectRoutes);
api.route("/blogs", blogRoutes);
api.route("/schedules", scheduleRoutes);
api.route("/taxonomies", taxonomyRoutes);
api.route("/locks", lockRoutes);
api.route("/resume", resumeRoutes);
api.route("/apps", appsRoutes);
api.route("/collaborators", collaboratorRoutes);
api.route("/messages", messageRoutes);
api.route("/batch-jobs", batchJobRoutes);
api.route("/analytics", analyticsRoutes);
api.route("/public", publicRoutes);

// ─── Caching Implementation (Info Mapping) ────────────────────────────────────
// Karena saat ini semua routing kita menggunakan data mutation (PUT, DELETE, POST)
// maka fungsi cache dinonaktifkan di dalamnya (Hono cache aman di metode GET/HEAD).
//
// Saat endpoint pencarian list/detail dibuat, penggunaannya di sini (melanjutkan route api):
// api.get("/projects", cachedList(), handler)
// api.get("/projects/:slug", cachedDetail(), handler)
// api.get("/resume", cachedStatic(), handler)

// Mount API to /api/v1
app.route("/api/v1", api);

app.get("/", (c) => {
	return c.text("Flokas Portfolio API is running securely!");
});

// ─── Error Handling ───────────────────────────────────────────────────────────
app.notFound((c) => {
	return c.json({ success: false, error: "Route Not Found" }, 404);
});

export default app;
