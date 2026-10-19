import type { AppContext } from "@lib/core/context";
import type { Hono } from "hono";

/** Kontrak tiap modul: mount di /public/<path> dan/atau /admin/<path>. null = tidak ada router itu. */
export interface RouteModule {
    readonly path: string;
    buildPublic(): Hono<AppContext> | null;
    buildAdmin(): Hono<AppContext> | null;
}
