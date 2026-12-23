/** biome-ignore-all lint/suspicious/noExplicitAny: services are tested against hand-made fakes */
import { CrudService } from "@lib/core/crud.service";
import { NotFoundError, ServiceUnavailableError } from "@lib/core/errors";
import { LinkedService } from "@lib/core/linked.service";
import type { Db } from "@lib/db/client";
import type { OwnerResolver } from "@lib/db/owner-resolver";
import { RelationRepository } from "@lib/db/relation.repository";
import { CvVariantsService, ITEM_LINKS } from "@lib/modules/cv-variants/cv-variants.service";
import { describe, expect, it, vi } from "vitest";

const owner = (id = "p1") => ({ getProfileId: vi.fn(async () => id) }) as unknown as OwnerResolver;

describe("CrudService", () => {
    function setup() {
        const repo = {
            list: vi.fn(async () => [{ id: "1" }]),
            getById: vi.fn(async (_p: string, _s: string, id: string) => ({ id })),
            getBySlug: vi.fn(async (_p: string, _s: string, slug: string) => ({ slug })),
            create: vi.fn(async (_p: string, dto: object) => ({ id: "new", ...dto })),
            update: vi.fn(async (_p: string, id: string, dto: object) => ({ id, ...dto })),
            remove: vi.fn(async () => undefined),
        };
        return { repo, service: new CrudService(repo as any, owner("p1")) };
    }

    it("list passes the owner profile, scope and filters (default filters = {})", async () => {
        const { repo, service } = setup();

        await service.list("public");
        await service.list("admin", { status: "x" });

        expect(repo.list).toHaveBeenNthCalledWith(1, "p1", "public", {});
        expect(repo.list).toHaveBeenNthCalledWith(2, "p1", "admin", { status: "x" });
    });

    it("get and getBySlug are scoped to the owner", async () => {
        const { repo, service } = setup();

        expect(await service.get("admin", "i1")).toEqual({ id: "i1" });
        expect(await service.getBySlug("public", "s1")).toEqual({ slug: "s1" });
        expect(repo.getById).toHaveBeenCalledWith("p1", "admin", "i1");
        expect(repo.getBySlug).toHaveBeenCalledWith("p1", "public", "s1");
    });

    it("create and update delegate with the owner profile", async () => {
        const { repo, service } = setup();

        expect(await service.create({ name: "A" })).toEqual({ id: "new", name: "A" });
        expect(await service.update("i1", { name: "B" })).toEqual({ id: "i1", name: "B" });
        expect(repo.create).toHaveBeenCalledWith("p1", { name: "A" });
        expect(repo.update).toHaveBeenCalledWith("p1", "i1", { name: "B" });
    });

    it("remove returns the deleted id", async () => {
        const { repo, service } = setup();

        expect(await service.remove("i1")).toEqual({ id: "i1" });
        expect(repo.remove).toHaveBeenCalledWith("p1", "i1");
    });

    it("remove propagates NotFoundError instead of returning an id", async () => {
        const { repo, service } = setup();
        repo.remove.mockRejectedValueOnce(new NotFoundError());

        await expect(service.remove("missing")).rejects.toBeInstanceOf(NotFoundError);
    });

    it("never reaches the repository when the owner cannot be resolved", async () => {
        const { repo } = setup();
        const failing = {
            getProfileId: vi.fn(async () => {
                throw new ServiceUnavailableError("Profile has not been seeded yet");
            }),
        } as unknown as OwnerResolver;
        const service = new CrudService(repo as any, failing);

        await expect(service.list("admin")).rejects.toBeInstanceOf(ServiceUnavailableError);
        await expect(service.create({})).rejects.toBeInstanceOf(ServiceUnavailableError);
        expect(repo.list).not.toHaveBeenCalled();
        expect(repo.create).not.toHaveBeenCalled();
    });
});

describe("LinkedService (decision table: configured relations x operation)", () => {
    function setup(spec: ConstructorParameters<typeof LinkedService>[3]) {
        const order: string[] = [];
        const repo = {
            getById: vi.fn(async (_p: string, _s: string, id: string) => {
                order.push("getById");
                return { id };
            }),
        };
        const relations = {
            replaceLinks: vi.fn(async () => void order.push("replaceLinks")),
            replaceBullets: vi.fn(async () => void order.push("replaceBullets")),
        };
        const service = new LinkedService(repo as any, owner("p1"), relations as any, spec);
        return { repo, relations, service, order };
    }

    const both = {
        skills: { table: "experience_skills", ownerCol: "experience_id" },
        bullets: { table: "experience_bullets", ownerCol: "experience_id" },
    };

    it("replaceSkills checks ownership, replaces the links, then re-reads the row", async () => {
        const { repo, relations, service, order } = setup(both);

        const row = await service.replaceSkills("e1", ["s1", "s2"]);

        expect(order).toEqual(["getById", "replaceLinks", "getById"]);
        expect(repo.getById).toHaveBeenCalledWith("p1", "admin", "e1");
        expect(relations.replaceLinks).toHaveBeenCalledWith("experience_skills", "experience_id", "e1", "skill_id", [
            "s1",
            "s2",
        ]);
        expect(row).toEqual({ id: "e1" });
    });

    it("replaceBullets checks ownership, replaces the bullets, then re-reads the row", async () => {
        const { relations, service, order } = setup(both);

        await service.replaceBullets("e1", ["a", "b"]);

        expect(order).toEqual(["getById", "replaceBullets", "getById"]);
        expect(relations.replaceBullets).toHaveBeenCalledWith("experience_bullets", "experience_id", "e1", ["a", "b"]);
    });

    it("an empty list is passed through (it clears all links)", async () => {
        const { relations, service } = setup(both);

        await service.replaceSkills("e1", []);
        await service.replaceBullets("e1", []);

        expect(relations.replaceLinks).toHaveBeenCalledWith(expect.anything(), expect.anything(), "e1", "skill_id", []);
        expect(relations.replaceBullets).toHaveBeenCalledWith(expect.anything(), expect.anything(), "e1", []);
    });

    it("skills-only spec: replaceBullets fails without touching the database", async () => {
        const { repo, relations, service } = setup({ skills: both.skills });

        await expect(service.replaceBullets("e1", ["a"])).rejects.toThrow(
            'Relation "bullets" is not configured for this service',
        );
        expect(repo.getById).not.toHaveBeenCalled();
        expect(relations.replaceBullets).not.toHaveBeenCalled();
    });

    it("bullets-only spec: replaceSkills fails without touching the database", async () => {
        const { repo, relations, service } = setup({ bullets: both.bullets });

        await expect(service.replaceSkills("e1", ["s1"])).rejects.toThrow(
            'Relation "skills" is not configured for this service',
        );
        expect(repo.getById).not.toHaveBeenCalled();
        expect(relations.replaceLinks).not.toHaveBeenCalled();
    });

    it("an empty spec rejects both operations", async () => {
        const { service } = setup({});

        await expect(service.replaceSkills("e1", [])).rejects.toThrow(/not configured/);
        await expect(service.replaceBullets("e1", [])).rejects.toThrow(/not configured/);
    });

    it("does not modify anything when the row is not owned (404 from the ownership check)", async () => {
        const { repo, relations, service } = setup(both);
        repo.getById.mockRejectedValueOnce(new NotFoundError());

        await expect(service.replaceSkills("foreign", ["s1"])).rejects.toBeInstanceOf(NotFoundError);
        expect(relations.replaceLinks).not.toHaveBeenCalled();
    });

    it("surfaces a failure of the replacement and skips the final re-read", async () => {
        const { repo, relations, service } = setup(both);
        relations.replaceLinks.mockRejectedValueOnce(new Error("rpc failed"));

        await expect(service.replaceSkills("e1", ["s1"])).rejects.toThrow("rpc failed");
        expect(repo.getById).toHaveBeenCalledTimes(1);
    });
});

describe("RelationRepository", () => {
    const fakeDb = (error: unknown = null) => {
        const rpc = vi.fn(async (..._args: unknown[]) => ({ data: null, error }));
        return { db: { rpc } as unknown as Db, rpc };
    };

    it("replaceLinks maps its arguments to the replace_links RPC, unordered by default", async () => {
        const { db, rpc } = fakeDb();
        await new RelationRepository(db).replaceLinks("t", "owner_id", "o1", "skill_id", ["a"]);

        expect(rpc).toHaveBeenCalledWith("replace_links", {
            p_table: "t",
            p_owner_col: "owner_id",
            p_owner_id: "o1",
            p_other_col: "skill_id",
            p_other_ids: ["a"],
            p_ordered: false,
        });
    });

    it("replaceLinks sends p_ordered: true when asked", async () => {
        const { db, rpc } = fakeDb();
        await new RelationRepository(db).replaceLinks("t", "c", "o", "x", [], true);

        expect(rpc.mock.calls[0][1]).toMatchObject({ p_ordered: true, p_other_ids: [] });
    });

    it("replaceBullets maps its arguments to the replace_bullets RPC", async () => {
        const { db, rpc } = fakeDb();
        await new RelationRepository(db).replaceBullets("t", "owner_id", "o1", ["x", "y"]);

        expect(rpc).toHaveBeenCalledWith("replace_bullets", {
            p_table: "t",
            p_owner_col: "owner_id",
            p_owner_id: "o1",
            p_contents: ["x", "y"],
        });
    });

    it("setDefaultCvVariant maps to the set_default_cv_variant RPC", async () => {
        const { db, rpc } = fakeDb();
        await new RelationRepository(db).setDefaultCvVariant("v1");

        expect(rpc).toHaveBeenCalledWith("set_default_cv_variant", { p_variant_id: "v1" });
    });

    it.each([
        ["replaceLinks", (r: RelationRepository) => r.replaceLinks("t", "c", "o", "x", [])],
        ["replaceBullets", (r: RelationRepository) => r.replaceBullets("t", "c", "o", [])],
        ["setDefaultCvVariant", (r: RelationRepository) => r.setDefaultCvVariant("v")],
    ])("%s translates an RPC error (foreign key violation -> 422)", async (_name, call) => {
        const { db } = fakeDb({ code: "23503", message: "fk" });
        await expect(call(new RelationRepository(db))).rejects.toMatchObject({ status: 422 });
    });
});

describe("CvVariantsService", () => {
    const profile = { full_name: "Ezra", email: "e@x.com", phone: "+62 812", city: "Jakarta", country: "Indonesia" };
    const variant = { id: "v1", name: "QA", locale: "en", is_default: false };

    function setup() {
        const repo = {
            getById: vi.fn(async () => ({ id: "v1" })),
            findResolved: vi.fn(async () => variant),
            findDefaultId: vi.fn(async () => "v1"),
        };
        const relations = {
            replaceLinks: vi.fn(async (..._args: unknown[]) => undefined),
            setDefaultCvVariant: vi.fn(async () => undefined),
        };
        const profiles = { findById: vi.fn(async () => profile) };
        const service = new CvVariantsService(repo as any, owner("p1"), relations as any, profiles as any);
        return { repo, relations, profiles, service };
    }

    describe("setItems", () => {
        it("replaces only the supplied keys, in the fixed table order, with ordering enabled", async () => {
            const { relations, service } = setup();

            await service.setItems("v1", { skill_ids: ["s1"], experience_ids: ["e1", "e2"] });

            expect(relations.replaceLinks.mock.calls).toEqual([
                ["cv_variant_experiences", "variant_id", "v1", "experience_id", ["e1", "e2"], true],
                ["cv_variant_skills", "variant_id", "v1", "skill_id", ["s1"], true],
            ]);
        });

        it("handles all five keys in the order of ITEM_LINKS", async () => {
            const { relations, service } = setup();

            await service.setItems("v1", {
                skill_ids: ["s"],
                project_ids: ["p"],
                certification_ids: ["c"],
                education_ids: ["ed"],
                experience_ids: ["ex"],
            });

            expect(relations.replaceLinks.mock.calls.map((c) => c[0])).toEqual(
                Object.values(ITEM_LINKS).map((l) => l.table),
            );
        });

        it("treats an empty array as 'clear this section' (still calls the RPC)", async () => {
            const { relations, service } = setup();

            await service.setItems("v1", { project_ids: [] });

            expect(relations.replaceLinks).toHaveBeenCalledTimes(1);
            expect(relations.replaceLinks.mock.calls[0][4]).toEqual([]);
        });

        it("makes no RPC when no key is supplied but still returns the resolved document", async () => {
            const { relations, service } = setup();

            const doc = await service.setItems("v1", {});

            expect(relations.replaceLinks).not.toHaveBeenCalled();
            expect(doc.variant.id).toBe("v1");
        });

        it("does nothing when the variant is not owned (NotFoundError before any RPC)", async () => {
            const { repo, relations, service } = setup();
            repo.getById.mockRejectedValueOnce(new NotFoundError());

            await expect(service.setItems("foreign", { skill_ids: ["s"] })).rejects.toBeInstanceOf(NotFoundError);
            expect(relations.replaceLinks).not.toHaveBeenCalled();
        });

        it("partial failure: earlier tables stay saved, the error surfaces, nothing is resolved", async () => {
            const { repo, relations, service } = setup();
            relations.replaceLinks.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("second failed"));

            await expect(service.setItems("v1", { experience_ids: ["e"], skill_ids: ["s"] })).rejects.toThrow(
                "second failed",
            );
            expect(relations.replaceLinks).toHaveBeenCalledTimes(2);
            expect(repo.findResolved).not.toHaveBeenCalled();
        });
    });

    describe("setDefault", () => {
        it("checks ownership, calls the atomic RPC, then re-reads the variant", async () => {
            const { repo, relations, service } = setup();

            const row = await service.setDefault("v1");

            expect(repo.getById).toHaveBeenCalledTimes(2);
            expect(repo.getById).toHaveBeenCalledWith("p1", "admin", "v1");
            expect(relations.setDefaultCvVariant).toHaveBeenCalledWith("v1");
            expect(row).toEqual({ id: "v1" });
        });

        it("does not call the RPC for a variant that is not owned", async () => {
            const { repo, relations, service } = setup();
            repo.getById.mockRejectedValueOnce(new NotFoundError());

            await expect(service.setDefault("foreign")).rejects.toBeInstanceOf(NotFoundError);
            expect(relations.setDefaultCvVariant).not.toHaveBeenCalled();
        });
    });

    describe("resolve / resolveDefault", () => {
        it("loads the variant and the full profile and builds the document", async () => {
            const { repo, profiles, service } = setup();

            const doc = await service.resolve("v1");

            expect(repo.findResolved).toHaveBeenCalledWith("p1", "v1");
            expect(profiles.findById).toHaveBeenCalledWith("p1", "admin");
            expect(doc.basics.email).toBe("e@x.com");
            expect(doc.basics.phone).toBe("+62 812");
        });

        it("resolveDefault looks up the default id first", async () => {
            const { repo, service } = setup();
            repo.findDefaultId.mockResolvedValueOnce("v-default");

            await service.resolveDefault();

            expect(repo.findResolved).toHaveBeenCalledWith("p1", "v-default");
        });

        it("resolveDefault fails with NotFoundError when no default variant exists", async () => {
            const { repo, service } = setup();
            repo.findDefaultId.mockRejectedValueOnce(new NotFoundError());

            await expect(service.resolveDefault()).rejects.toBeInstanceOf(NotFoundError);
            expect(repo.findResolved).not.toHaveBeenCalled();
        });
    });

    describe("resolveDefaultPublic (privacy)", () => {
        it("removes the phone number but keeps the other contact fields", async () => {
            const { service } = setup();

            const doc = await service.resolveDefaultPublic();

            expect("phone" in doc.basics).toBe(false);
            expect(doc.basics.email).toBe("e@x.com");
            expect(doc.basics.full_name).toBe("Ezra");
        });

        it("keeps every other section of the document", async () => {
            const { service } = setup();

            const doc = await service.resolveDefaultPublic();

            expect(Object.keys(doc).sort()).toEqual(
                ["basics", "certifications", "education", "experiences", "projects", "skills", "variant"].sort(),
            );
        });

        it("never contains the phone number anywhere in the serialised output", async () => {
            const { service } = setup();
            expect(JSON.stringify(await service.resolveDefaultPublic())).not.toContain("+62 812");
        });
    });
});
