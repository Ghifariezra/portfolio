/** biome-ignore-all lint/suspicious/noExplicitAny: controllers are tested against hand-made fake services */
import type { AppContext } from "@lib/core/context";
import { AdminGuard } from "@lib/http/admin-guard";
import { errorHandler } from "@lib/http/error-handler";
import { LinkedResourceController, ResourceController } from "@lib/http/resource.controller";
import type { RouteModule } from "@lib/http/route-module";
import { CvVariantsController } from "@lib/modules/cv-variants/cv-variants.controller";
import { atLeastOne } from "@lib/validation/common";
import { Hono } from "hono";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

const TOKEN = "t".repeat(24);
const AUTH = { Authorization: `Bearer ${TOKEN}` };
const uuid = () => crypto.randomUUID();

const schemas = {
    create: z.strictObject({ name: z.string().min(1) }),
    update: atLeastOne(z.strictObject({ name: z.string().min(1) }).partial()),
};

function fakeService() {
    return {
        list: vi.fn(async (_scope: string, _filters: object) => [{ id: "1" }]),
        get: vi.fn(async (_scope: string, id: string) => ({ id })),
        getBySlug: vi.fn(async (_scope: string, slug: string) => ({ slug })),
        create: vi.fn(async (dto: object) => ({ id: "new", ...dto })),
        update: vi.fn(async (id: string, dto: object) => ({ id, ...dto })),
        remove: vi.fn(async (id: string) => ({ id })),
        replaceSkills: vi.fn(async (id: string, ids: string[]) => ({ id, skills: ids })),
        replaceBullets: vi.fn(async (id: string, bullets: string[]) => ({ id, bullets })),
    };
}

function mount(module: RouteModule, container: unknown) {
    const app = new Hono<AppContext>();
    app.use("*", async (c, next) => {
        c.set("container", container as any);
        await next();
    });
    const pub = module.buildPublic();
    if (pub) app.route(`/public/${module.path}`, pub);
    const adm = module.buildAdmin();
    if (adm) app.route(`/admin/${module.path}`, adm);
    app.onError(errorHandler);
    return app;
}

function setup(config: { slug?: boolean; bullets?: boolean; publicRead?: boolean } = { slug: true, bullets: true }) {
    const service = fakeService();
    const controller = new LinkedResourceController({
        path: "things",
        resolve: () => service as any,
        schemas,
        ...config,
    });
    return { service, controller, app: mount(controller, { guard: new AdminGuard(TOKEN) }) };
}

const jsonInit = (method: string, body?: unknown, headers: Record<string, string> = AUTH): RequestInit => ({
    method,
    headers: { "Content-Type": "application/json", ...headers },
    // GET/HEAD requests cannot carry a body
    ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }),
});

describe("public routes", () => {
    it("GET / lists with the public scope and forwards the query as filters", async () => {
        const { app, service } = setup();

        const res = await app.request("/public/things?status=active&x=1");

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ data: [{ id: "1" }] });
        expect(service.list).toHaveBeenCalledWith("public", { status: "active", x: "1" });
    });

    it("GET / without a query passes empty filters", async () => {
        const { app, service } = setup();
        await app.request("/public/things");
        expect(service.list).toHaveBeenCalledWith("public", {});
    });

    it("sends the public cache policy on a successful GET", async () => {
        const { app } = setup();
        const res = await app.request("/public/things");
        expect(res.headers.get("Cache-Control")).toContain("max-age=60");
    });

    it("GET /:slug reads by slug when slug support is enabled", async () => {
        const { app, service } = setup();

        const res = await app.request("/public/things/my-slug");

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ data: { slug: "my-slug" } });
        expect(service.getBySlug).toHaveBeenCalledWith("public", "my-slug");
    });

    it("GET /:slug does not exist when slug support is disabled", async () => {
        const { app, service } = setup({ slug: false });

        expect((await app.request("/public/things/my-slug")).status).toBe(404);
        expect(service.getBySlug).not.toHaveBeenCalled();
    });

    it.each([
        [1, 200],
        [100, 200],
        [101, 422],
    ])("slug of %i characters -> %i", async (length, status) => {
        const { app } = setup();
        expect((await app.request(`/public/things/${"a".repeat(length)}`)).status).toBe(status);
    });

    it("publicRead: false removes the public router entirely", async () => {
        const { app, controller } = setup({ slug: true, publicRead: false });

        expect(controller.buildPublic()).toBeNull();
        expect((await app.request("/public/things")).status).toBe(404);
    });

    it.each(["POST", "PATCH", "PUT", "DELETE"])("public %s is not routable", async (method) => {
        const { app, service } = setup();

        const res = await app.request("/public/things", { method });

        expect(res.status).toBe(404);
        expect(service.create).not.toHaveBeenCalled();
        expect(service.remove).not.toHaveBeenCalled();
    });
});

describe("admin routes: authentication (decision table: route x credentials)", () => {
    const id = uuid();
    const routes: [string, string, unknown][] = [
        ["GET", "/admin/things", undefined],
        ["GET", `/admin/things/${id}`, undefined],
        ["POST", "/admin/things", { name: "a" }],
        ["PATCH", `/admin/things/${id}`, { name: "a" }],
        ["DELETE", `/admin/things/${id}`, undefined],
        ["PUT", `/admin/things/${id}/skills`, { skill_ids: [] }],
        ["PUT", `/admin/things/${id}/bullets`, { bullets: [] }],
    ];

    it.each(routes)("%s %s without a token -> 401 and the service is never called", async (method, path, body) => {
        const { app, service } = setup();

        const res = await app.request(path, jsonInit(method, body, {}));

        expect(res.status).toBe(401);
        for (const fn of Object.values(service)) expect(fn).not.toHaveBeenCalled();
    });

    it.each(routes)("%s %s with a wrong token -> 401", async (method, path, body) => {
        const { app } = setup();
        const res = await app.request(path, jsonInit(method, body, { Authorization: `Bearer ${"x".repeat(24)}` }));
        expect(res.status).toBe(401);
    });

    it("fails closed with 503 when the server has no valid admin token configured", async () => {
        const service = fakeService();
        const controller = new ResourceController({ path: "things", resolve: () => service as any, schemas });
        const app = mount(controller, { guard: new AdminGuard(undefined) });

        const res = await app.request("/admin/things", { headers: AUTH });

        expect(res.status).toBe(503);
        expect(service.list).not.toHaveBeenCalled();
    });
});

describe("admin routes: CRUD", () => {
    it("GET / lists with the admin scope", async () => {
        const { app, service } = setup();

        const res = await app.request("/admin/things?is_visible=false", { headers: AUTH });

        expect(res.status).toBe(200);
        expect(service.list).toHaveBeenCalledWith("admin", { is_visible: "false" });
    });

    it("GET /:id reads a single record", async () => {
        const { app, service } = setup();
        const id = uuid();

        const res = await app.request(`/admin/things/${id}`, { headers: AUTH });

        expect(await res.json()).toEqual({ data: { id } });
        expect(service.get).toHaveBeenCalledWith("admin", id);
    });

    it.each(["abc", "123", "not-a-uuid"])("GET /%s -> 422 (invalid id) without calling the service", async (value) => {
        const { app, service } = setup();

        const res = await app.request(`/admin/things/${value}`, { headers: AUTH });

        expect(res.status).toBe(422);
        expect(service.get).not.toHaveBeenCalled();
    });

    it("POST with a valid body -> 201 and the created record", async () => {
        const { app, service } = setup();

        const res = await app.request("/admin/things", jsonInit("POST", { name: "x" }));

        expect(res.status).toBe(201);
        expect(await res.json()).toEqual({ data: { id: "new", name: "x" } });
        expect(service.create).toHaveBeenCalledWith({ name: "x" });
    });

    it.each([
        ["an empty object", {}],
        ["an empty name", { name: "" }],
        ["an unknown key", { name: "x", profile_id: "attacker" }],
        ["a wrong type", { name: 5 }],
        ["malformed JSON", "{oops"],
        ["an empty body", ""],
    ])("POST with %s -> 422 and nothing is created", async (_label, body) => {
        const { app, service } = setup();

        const res = await app.request("/admin/things", jsonInit("POST", body));

        expect(res.status).toBe(422);
        expect(service.create).not.toHaveBeenCalled();
    });

    it("PATCH with a valid partial body -> 200", async () => {
        const { app, service } = setup();
        const id = uuid();

        const res = await app.request(`/admin/things/${id}`, jsonInit("PATCH", { name: "y" }));

        expect(res.status).toBe(200);
        expect(service.update).toHaveBeenCalledWith(id, { name: "y" });
    });

    it.each([
        ["an empty body object", {}, uuid()],
        ["an invalid field", { name: "" }, uuid()],
        ["an invalid id", { name: "y" }, "nope"],
    ])("PATCH with %s -> 422", async (_label, body, id) => {
        const { app, service } = setup();

        const res = await app.request(`/admin/things/${id}`, jsonInit("PATCH", body));

        expect(res.status).toBe(422);
        expect(service.update).not.toHaveBeenCalled();
    });

    it("DELETE -> 200 with the deleted id", async () => {
        const { app, service } = setup();
        const id = uuid();

        const res = await app.request(`/admin/things/${id}`, { method: "DELETE", headers: AUTH });

        expect(await res.json()).toEqual({ data: { id } });
        expect(service.remove).toHaveBeenCalledWith(id);
    });

    it("DELETE with an invalid id -> 422", async () => {
        const { app, service } = setup();

        const res = await app.request("/admin/things/nope", { method: "DELETE", headers: AUTH });

        expect(res.status).toBe(422);
        expect(service.remove).not.toHaveBeenCalled();
    });
});

describe("LinkedResourceController: PUT /:id/skills", () => {
    it("replaces the skill list and removes duplicate ids", async () => {
        const { app, service } = setup();
        const [id, a, b] = [uuid(), uuid(), uuid()];

        const res = await app.request(`/admin/things/${id}/skills`, jsonInit("PUT", { skill_ids: [a, b, a] }));

        expect(res.status).toBe(200);
        expect(service.replaceSkills).toHaveBeenCalledWith(id, [a, b]);
    });

    it("accepts an empty list (clears all skills)", async () => {
        const { app, service } = setup();
        const id = uuid();

        const res = await app.request(`/admin/things/${id}/skills`, jsonInit("PUT", { skill_ids: [] }));

        expect(res.status).toBe(200);
        expect(service.replaceSkills).toHaveBeenCalledWith(id, []);
    });

    it.each([
        ["a missing key", {}],
        ["a non-uuid entry", { skill_ids: ["abc"] }],
        ["a non-array value", { skill_ids: "abc" }],
        ["an unrelated key", { bullets: [] }],
    ])("rejects %s with 422", async (_label, body) => {
        const { app, service } = setup();

        const res = await app.request(`/admin/things/${uuid()}/skills`, jsonInit("PUT", body));

        expect(res.status).toBe(422);
        expect(service.replaceSkills).not.toHaveBeenCalled();
    });

    it("is available even when bullets are disabled", async () => {
        const { app } = setup({ slug: true, bullets: false });
        const res = await app.request(`/admin/things/${uuid()}/skills`, jsonInit("PUT", { skill_ids: [] }));
        expect(res.status).toBe(200);
    });
});

describe("LinkedResourceController: PUT /:id/bullets", () => {
    it("replaces the bullets in the given order", async () => {
        const { app, service } = setup();
        const id = uuid();

        const res = await app.request(`/admin/things/${id}/bullets`, jsonInit("PUT", { bullets: ["one", "two"] }));

        expect(res.status).toBe(200);
        expect(service.replaceBullets).toHaveBeenCalledWith(id, ["one", "two"]);
    });

    it.each([
        [50, 200],
        [51, 422],
    ])("a list of %i bullets -> %i", async (n, status) => {
        const { app } = setup();
        const bullets = Array.from({ length: n }, (_, i) => `b${i}`);

        const res = await app.request(`/admin/things/${uuid()}/bullets`, jsonInit("PUT", { bullets }));

        expect(res.status).toBe(status);
    });

    it.each([
        ["an empty bullet", { bullets: [""] }],
        ["a whitespace-only bullet", { bullets: ["  "] }],
        ["a 1001 character bullet", { bullets: ["a".repeat(1001)] }],
        ["a missing key", {}],
    ])("rejects %s with 422", async (_label, body) => {
        const { app, service } = setup();

        const res = await app.request(`/admin/things/${uuid()}/bullets`, jsonInit("PUT", body));

        expect(res.status).toBe(422);
        expect(service.replaceBullets).not.toHaveBeenCalled();
    });

    it("does not exist when bullets are disabled", async () => {
        const { app, service } = setup({ slug: true, bullets: false });

        const res = await app.request(`/admin/things/${uuid()}/bullets`, jsonInit("PUT", { bullets: ["a"] }));

        expect(res.status).toBe(404);
        expect(service.replaceBullets).not.toHaveBeenCalled();
    });
});

describe("CvVariantsController (custom public router and route ordering)", () => {
    function setupCv() {
        const cvVariants = {
            resolveDefault: vi.fn(async () => ({ kind: "default" })),
            resolveDefaultPublic: vi.fn(async () => ({ kind: "public" })),
            resolve: vi.fn(async (id: string) => ({ kind: "byId", id })),
            setItems: vi.fn(async (id: string, items: object) => ({ id, items })),
            setDefault: vi.fn(async (id: string) => ({ id, is_default: true })),
        };
        const app = mount(new CvVariantsController(), { guard: new AdminGuard(TOKEN), cvVariants });
        return { app, cvVariants };
    }

    it("public GET /default returns the phone-free default CV with a public cache policy", async () => {
        const { app, cvVariants } = setupCv();

        const res = await app.request("/public/cv-variants/default");

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ data: { kind: "public" } });
        expect(res.headers.get("Cache-Control")).toContain("public");
        expect(cvVariants.resolveDefaultPublic).toHaveBeenCalledOnce();
    });

    it.each(["/public/cv-variants", `/public/cv-variants/${uuid()}`, "/public/cv-variants/default/resolved"])(
        "the public router exposes nothing else (%s -> 404)",
        async (path) => {
            const { app } = setupCv();
            expect((await app.request(path)).status).toBe(404);
        },
    );

    it("admin GET /default/resolved is matched before /:id/resolved", async () => {
        const { app, cvVariants } = setupCv();

        const res = await app.request("/admin/cv-variants/default/resolved", { headers: AUTH });

        expect(await res.json()).toEqual({ data: { kind: "default" } });
        expect(cvVariants.resolveDefault).toHaveBeenCalledOnce();
        expect(cvVariants.resolve).not.toHaveBeenCalled();
    });

    it("admin GET /:id/resolved resolves a specific variant", async () => {
        const { app, cvVariants } = setupCv();
        const id = uuid();

        const res = await app.request(`/admin/cv-variants/${id}/resolved`, { headers: AUTH });

        expect(await res.json()).toEqual({ data: { kind: "byId", id } });
        expect(cvVariants.resolve).toHaveBeenCalledWith(id);
    });

    it("admin GET /:id/resolved with an invalid id -> 422", async () => {
        const { app, cvVariants } = setupCv();

        const res = await app.request("/admin/cv-variants/nope/resolved", { headers: AUTH });

        expect(res.status).toBe(422);
        expect(cvVariants.resolve).not.toHaveBeenCalled();
    });

    it("admin POST /:id/default marks the variant as default", async () => {
        const { app, cvVariants } = setupCv();
        const id = uuid();

        const res = await app.request(`/admin/cv-variants/${id}/default`, { method: "POST", headers: AUTH });

        expect(res.status).toBe(200);
        expect(cvVariants.setDefault).toHaveBeenCalledWith(id);
    });

    it("admin PUT /:id/items forwards a valid body", async () => {
        const { app, cvVariants } = setupCv();
        const [id, skill] = [uuid(), uuid()];

        const res = await app.request(`/admin/cv-variants/${id}/items`, jsonInit("PUT", { skill_ids: [skill] }));

        expect(res.status).toBe(200);
        expect(cvVariants.setItems).toHaveBeenCalledWith(id, { skill_ids: [skill] });
    });

    it.each([
        ["an empty body", {}],
        ["an unknown key", { experience_ids: [], other: [] }],
        ["a non-uuid id", { skill_ids: ["abc"] }],
    ])("admin PUT /:id/items rejects %s with 422", async (_label, body) => {
        const { app, cvVariants } = setupCv();

        const res = await app.request(`/admin/cv-variants/${uuid()}/items`, jsonInit("PUT", body));

        expect(res.status).toBe(422);
        expect(cvVariants.setItems).not.toHaveBeenCalled();
    });

    it("admin routes of the CV controller also require the token", async () => {
        const { app } = setupCv();

        expect((await app.request("/admin/cv-variants/default/resolved")).status).toBe(401);
        expect((await app.request(`/admin/cv-variants/${uuid()}/default`, { method: "POST" })).status).toBe(401);
    });
});
