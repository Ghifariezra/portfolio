/** biome-ignore-all lint/suspicious/noExplicitAny: fake query builder is assembled dynamically */
/** biome-ignore-all lint/suspicious/noThenProperty: fake query builder */
import { BadRequestError, ConflictError, NotFoundError } from "@lib/core/errors";
import { BaseRepository, type Filters, type Scope } from "@lib/db/base.repository";
import type { Db, Row } from "@lib/db/client";
import { describe, expect, it, vi } from "vitest";

type Result = { data: unknown; error: unknown };
type Call = [string, unknown[]];

/** Records every builder call; awaiting the chain, single() and maybeSingle() all resolve to `result`. */
function fakeDb(result: Result) {
    const calls: Call[] = [];
    const chain: Record<string, any> = {};
    for (const m of ["select", "eq", "order", "insert", "update", "delete"]) {
        chain[m] = (...args: unknown[]) => {
            calls.push([m, args]);
            return chain;
        };
    }
    chain.maybeSingle = async () => result;
    chain.single = async () => result;
    chain.then = (resolve: (v: Result) => unknown, reject: (e: unknown) => unknown) =>
        Promise.resolve(result).then(resolve, reject);

    const from = vi.fn((table: string) => {
        calls.push(["from", [table]]);
        return chain;
    });

    const named = (name: string) => calls.filter(([m]) => m === name).map(([, args]) => args);
    return { db: { from } as unknown as Db, calls, named };
}

class TestRepo extends BaseRepository {
    protected readonly table = "things";
    protected readonly publicSelect = "id, name";
    protected readonly adminSelect = "*";
    protected readonly order = [{ column: "sort_order" }, { column: "name", ascending: false }];
    protected override readonly filterColumns = ["status", "is_visible"];
    protected override transform(row: Row): Row {
        return { ...row, transformed: true };
    }
}

const PROFILE = "p1";
const ok = (data: unknown): Result => ({ data, error: null });

describe("BaseRepository.list", () => {
    it("public scope: selects the public columns and forces profile_id + is_visible = true", async () => {
        const { db, named } = fakeDb(ok([]));
        await new TestRepo(db).list(PROFILE, "public");

        expect(named("from")).toEqual([["things"]]);
        expect(named("select")).toEqual([["id, name"]]);
        expect(named("eq")).toEqual([
            ["profile_id", PROFILE],
            ["is_visible", true],
        ]);
    });

    it("admin scope: selects the admin columns and does not force is_visible", async () => {
        const { db, named } = fakeDb(ok([]));
        await new TestRepo(db).list(PROFILE, "admin");

        expect(named("select")).toEqual([["*"]]);
        expect(named("eq")).toEqual([["profile_id", PROFILE]]);
    });

    it("applies every configured sort in order, ascending by default", async () => {
        const { db, named } = fakeDb(ok([]));
        await new TestRepo(db).list(PROFILE, "admin");

        expect(named("order")).toEqual([
            ["sort_order", { ascending: true }],
            ["name", { ascending: false }],
        ]);
    });

    describe("filters (decision table: scope x filter key)", () => {
        const base = [["profile_id", PROFILE]];
        const visible = [...base, ["is_visible", true]];

        it.each<[Scope, Filters, unknown[][]]>([
            ["public", {}, visible],
            ["public", { status: "active" }, [...visible, ["status", "active"]]],
            ["public", { is_visible: "false" }, visible],
            ["public", { unknown: "x" }, visible],
            ["public", { status: "active", is_visible: "false", unknown: "x" }, [...visible, ["status", "active"]]],
            ["admin", {}, base],
            ["admin", { status: "active" }, [...base, ["status", "active"]]],
            ["admin", { is_visible: "false" }, [...base, ["is_visible", "false"]]],
            ["admin", { unknown: "x" }, base],
            [
                "admin",
                { status: "a", is_visible: "true", unknown: "z" },
                [...base, ["status", "a"], ["is_visible", "true"]],
            ],
        ])("%s scope with filters %j", async (scope, filters, expectedEq) => {
            const { db, named } = fakeDb(ok([]));
            await new TestRepo(db).list(PROFILE, scope, filters);
            expect(named("eq")).toEqual(expectedEq);
        });
    });

    it("runs every row through transform()", async () => {
        const { db } = fakeDb(ok([{ id: 1 }, { id: 2 }]));
        const rows = await new TestRepo(db).list(PROFILE, "admin");

        expect(rows).toEqual([
            { id: 1, transformed: true },
            { id: 2, transformed: true },
        ]);
    });

    it("returns an empty list when nothing matches", async () => {
        const { db } = fakeDb(ok([]));
        expect(await new TestRepo(db).list(PROFILE, "public")).toEqual([]);
    });

    it("translates database errors", async () => {
        const { db } = fakeDb({ data: null, error: { code: "22P02", message: "bad" } });
        await expect(new TestRepo(db).list(PROFILE, "admin")).rejects.toBeInstanceOf(BadRequestError);
    });
});

describe("BaseRepository.getById / getBySlug", () => {
    it("getById filters on profile_id and id, and transforms the row", async () => {
        const { db, named } = fakeDb(ok({ id: "i1" }));
        const row = await new TestRepo(db).getById(PROFILE, "admin", "i1");

        expect(row).toEqual({ id: "i1", transformed: true });
        expect(named("eq")).toEqual([
            ["profile_id", PROFILE],
            ["id", "i1"],
        ]);
    });

    it("getBySlug filters on slug and keeps the public visibility rule", async () => {
        const { db, named } = fakeDb(ok({ slug: "s" }));
        await new TestRepo(db).getBySlug(PROFILE, "public", "s");

        expect(named("eq")).toEqual([
            ["profile_id", PROFILE],
            ["is_visible", true],
            ["slug", "s"],
        ]);
    });

    it.each(["getById", "getBySlug"] as const)("%s throws NotFoundError when no row matches", async (method) => {
        const { db } = fakeDb(ok(null));
        await expect(new TestRepo(db)[method](PROFILE, "admin", "x")).rejects.toBeInstanceOf(NotFoundError);
    });

    it("getById turns an invalid-uuid database error into a 400", async () => {
        const { db } = fakeDb({ data: null, error: { code: "22P02", message: "invalid uuid" } });
        await expect(new TestRepo(db).getById(PROFILE, "admin", "nope")).rejects.toBeInstanceOf(BadRequestError);
    });
});

describe("BaseRepository.create", () => {
    it("inserts the body with the owner's profile_id and returns the transformed row", async () => {
        const { db, named } = fakeDb(ok({ id: "new", name: "A" }));
        const row = await new TestRepo(db).create(PROFILE, { name: "A" });

        expect(named("insert")).toEqual([[{ name: "A", profile_id: PROFILE }]]);
        expect(named("select")).toEqual([["*"]]);
        expect(row).toEqual({ id: "new", name: "A", transformed: true });
    });

    it("overrides a profile_id smuggled into the body", async () => {
        const { db, named } = fakeDb(ok({ id: "new" }));
        await new TestRepo(db).create(PROFILE, { name: "A", profile_id: "attacker" });

        expect((named("insert")[0][0] as Row).profile_id).toBe(PROFILE);
    });

    it("translates a unique violation into a 409", async () => {
        const { db } = fakeDb({ data: null, error: { code: "23505", message: "dup" } });
        await expect(new TestRepo(db).create(PROFILE, { name: "A" })).rejects.toBeInstanceOf(ConflictError);
    });
});

describe("BaseRepository.update", () => {
    it("scopes the update to the id and the owner", async () => {
        const { db, named } = fakeDb(ok({ id: "i1", name: "B" }));
        const row = await new TestRepo(db).update(PROFILE, "i1", { name: "B" });

        expect(named("update")).toEqual([[{ name: "B" }]]);
        expect(named("eq")).toEqual([
            ["id", "i1"],
            ["profile_id", PROFILE],
        ]);
        expect(row.transformed).toBe(true);
    });

    it("throws NotFoundError when the row does not exist or belongs to someone else", async () => {
        const { db } = fakeDb(ok(null));
        await expect(new TestRepo(db).update(PROFILE, "i1", { name: "B" })).rejects.toBeInstanceOf(NotFoundError);
    });
});

describe("BaseRepository.remove", () => {
    it("resolves with nothing when one row was deleted, scoped to id and owner", async () => {
        const { db, named } = fakeDb(ok([{ id: "i1" }]));

        await expect(new TestRepo(db).remove(PROFILE, "i1")).resolves.toBeUndefined();
        expect(named("eq")).toEqual([
            ["id", "i1"],
            ["profile_id", PROFILE],
        ]);
    });

    it("throws NotFoundError when no row was deleted", async () => {
        const { db } = fakeDb(ok([]));
        await expect(new TestRepo(db).remove(PROFILE, "i1")).rejects.toBeInstanceOf(NotFoundError);
    });

    it("translates a foreign key violation into a 422", async () => {
        const { db } = fakeDb({ data: null, error: { code: "23503", message: "in use" } });
        await expect(new TestRepo(db).remove(PROFILE, "i1")).rejects.toMatchObject({ status: 422 });
    });
});
