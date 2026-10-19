import { AppError, ServiceUnavailableError } from "@lib/core/errors";
import type { Db } from "@lib/db/client";
import { type OwnerCache, OwnerResolver, sharedOwnerCache } from "@lib/db/owner-resolver";
import { afterEach, describe, expect, it, vi } from "vitest";

type Result = { data: unknown; error: unknown };

/** Fake Db whose result can change between calls, to simulate state changes in the database. */
function fakeDb(initial: Result) {
    const state = { result: initial };
    const from = vi.fn((_table: string) => {
        const chain: Record<string, unknown> = {};
        chain.select = () => chain;
        chain.order = () => chain;
        chain.limit = async () => state.result;
        return chain;
    });
    return { db: { from } as unknown as Db, from, state };
}

const seeded = (id = "p1"): Result => ({ data: [{ id }], error: null });
const empty: Result = { data: [], error: null };
const newCache = (): OwnerCache => ({ profileId: null });

afterEach(() => {
    sharedOwnerCache.profileId = null;
});

describe("OwnerResolver (state transition: cache empty -> cache filled)", () => {
    it("S0 -> S1: queries the profiles table once and stores the id", async () => {
        const { db, from } = fakeDb(seeded("p1"));
        const cache = newCache();

        expect(await new OwnerResolver(db, cache).getProfileId()).toBe("p1");
        expect(from).toHaveBeenCalledTimes(1);
        expect(from).toHaveBeenCalledWith("profiles");
        expect(cache.profileId).toBe("p1");
    });

    it("S1 -> S1: a second call is served from the cache without touching the database", async () => {
        const { db, from } = fakeDb(seeded("p1"));
        const resolver = new OwnerResolver(db, newCache());

        await resolver.getProfileId();
        await resolver.getProfileId();
        await resolver.getProfileId();

        expect(from).toHaveBeenCalledTimes(1);
    });

    it("starts in S1 when the cache is already filled (shared between requests in an isolate)", async () => {
        const { db, from } = fakeDb(seeded("other"));
        const cache: OwnerCache = { profileId: "cached" };

        expect(await new OwnerResolver(db, cache).getProfileId()).toBe("cached");
        expect(from).not.toHaveBeenCalled();
    });

    it("a stale cache wins over a changed database row (cache is never revalidated)", async () => {
        const { db, state } = fakeDb(seeded("p1"));
        const resolver = new OwnerResolver(db, newCache());

        await resolver.getProfileId();
        state.result = seeded("p2");

        expect(await resolver.getProfileId()).toBe("p1");
    });

    it("two resolvers with separate caches do not influence each other", async () => {
        const a = fakeDb(seeded("a"));
        const b = fakeDb(seeded("b"));

        expect(await new OwnerResolver(a.db, newCache()).getProfileId()).toBe("a");
        expect(await new OwnerResolver(b.db, newCache()).getProfileId()).toBe("b");
    });

    it("uses the module-wide shared cache when none is injected", async () => {
        const first = fakeDb(seeded("shared"));
        const second = fakeDb(seeded("ignored"));

        await new OwnerResolver(first.db).getProfileId();
        expect(sharedOwnerCache.profileId).toBe("shared");

        expect(await new OwnerResolver(second.db).getProfileId()).toBe("shared");
        expect(second.from).not.toHaveBeenCalled();
    });
});

describe("OwnerResolver (failure partitions)", () => {
    it("throws ServiceUnavailableError when the profile table is empty and leaves the cache empty", async () => {
        const { db } = fakeDb(empty);
        const cache = newCache();

        const err = await new OwnerResolver(db, cache).getProfileId().catch((e) => e);

        expect(err).toBeInstanceOf(ServiceUnavailableError);
        expect(err.status).toBe(503);
        expect(err.message).toBe("Profile has not been seeded yet");
        expect(cache.profileId).toBeNull();
    });

    it("S0 -> S0 -> S1: recovers once the profile is seeded (failure is not cached)", async () => {
        const { db, state, from } = fakeDb(empty);
        const resolver = new OwnerResolver(db, newCache());

        await expect(resolver.getProfileId()).rejects.toBeInstanceOf(ServiceUnavailableError);

        state.result = seeded("p1");
        expect(await resolver.getProfileId()).toBe("p1");
        expect(from).toHaveBeenCalledTimes(2);
    });

    it("translates a database error and does not cache anything", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        const { db } = fakeDb({ data: null, error: { code: "XX000", message: "boom" } });
        const cache = newCache();

        const err = await new OwnerResolver(db, cache).getProfileId().catch((e) => e);

        expect(err).toBeInstanceOf(AppError);
        expect(err.status).toBe(500);
        expect(cache.profileId).toBeNull();
    });

    it("picks the first row when more than one profile is returned", async () => {
        const { db } = fakeDb({ data: [{ id: "oldest" }, { id: "newer" }], error: null });
        expect(await new OwnerResolver(db, newCache()).getProfileId()).toBe("oldest");
    });
});
