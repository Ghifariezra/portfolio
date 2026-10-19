import {
    atLeastOne,
    bulletList,
    httpUrl,
    idList,
    idParam,
    isoDate,
    monthDate,
    nullableText,
    repoName,
    slugParam,
    sortOrder,
    text,
    uuid,
} from "@lib/validation/common";
import { rangeOrdered } from "@lib/validation/refinements";
import { describe, expect, it } from "vitest";
import { z } from "zod";

const ok = (schema: z.ZodType, value: unknown) => schema.safeParse(value).success;

describe("sortOrder (BVA around -100000 and 100000, EP for non-integers)", () => {
    it.each([
        [-100001, false],
        [-100000, true],
        [-99999, true],
        [0, true],
        [99999, true],
        [100000, true],
        [100001, false],
        [1.5, false],
        ["1", false],
        [Number.NaN, false],
        [null, false],
    ])("%j -> %s", (value, expected) => {
        expect(ok(sortOrder, value)).toBe(expected);
    });
});

describe("text(max)", () => {
    const five = text(5);

    it.each([
        ["", false],
        ["   ", false],
        ["a", true],
        ["12345", true],
        ["123456", false],
    ])("text(5) %j -> %s", (value, expected) => {
        expect(ok(five, value)).toBe(expected);
    });

    it("measures the length after trimming", () => {
        expect(ok(five, "  12345  ")).toBe(true);
        expect(five.parse("  ab  ")).toBe("ab");
    });

    it("defaults to a 5000 character limit", () => {
        expect(ok(text(), "a".repeat(5000))).toBe(true);
        expect(ok(text(), "a".repeat(5001))).toBe(false);
    });

    it("rejects non-strings", () => {
        expect(ok(five, 123)).toBe(false);
        expect(ok(five, null)).toBe(false);
        expect(ok(five, undefined)).toBe(false);
    });
});

describe("nullableText(max)", () => {
    const five = nullableText(5);

    it.each([
        [null, true],
        ["", true],
        ["12345", true],
        ["123456", false],
        [undefined, false],
        [5, false],
    ])("nullableText(5) %j -> %s", (value, expected) => {
        expect(ok(five, value)).toBe(expected);
    });

    it("trims surrounding whitespace", () => {
        expect(five.parse("  ab  ")).toBe("ab");
    });
});

describe("uuid / idParam / slugParam", () => {
    it("accepts a real uuid and rejects malformed ones", () => {
        const id = crypto.randomUUID();
        expect(ok(uuid, id)).toBe(true);
        expect(ok(uuid, `${id}0`)).toBe(false);
        expect(ok(uuid, id.slice(1))).toBe(false);
        expect(ok(uuid, "")).toBe(false);
        expect(ok(uuid, "abc")).toBe(false);
    });

    it("idParam requires the id key", () => {
        expect(ok(idParam, {})).toBe(false);
        expect(ok(idParam, { id: crypto.randomUUID() })).toBe(true);
    });

    it.each([
        ["", false],
        ["a", true],
        ["a".repeat(100), true],
        ["a".repeat(101), false],
    ])("slugParam length %#: %j -> %s", (slug, expected) => {
        expect(ok(slugParam, { slug })).toBe(expected);
    });
});

describe("monthDate", () => {
    it.each([
        ["2026-08", "2026-08-01"],
        ["2026-08-01", "2026-08-01"],
        ["2026-08-17", "2026-08-01"],
        ["2026-12-31", "2026-12-01"],
    ])("normalises %s to %s", (input, expected) => {
        expect(monthDate.parse(input)).toBe(expected);
    });

    it.each([
        "",
        "2026",
        "2026-8",
        "2026-08-1",
        "2026-00",
        "2026-13",
        "26-08",
        "2026/08",
        "2026-08-001",
        "abcd-08",
    ])("rejects %j", (value) => {
        expect(ok(monthDate, value)).toBe(false);
    });
});

describe("isoDate", () => {
    it("accepts YYYY-MM-DD", () => {
        expect(ok(isoDate, "2026-10-19")).toBe(true);
    });

    it.each(["", "2026-1-19", "2026/10/19", "20261019", "2026-10", "2026-10-19T00:00:00Z"])("rejects %j", (value) => {
        expect(ok(isoDate, value)).toBe(false);
    });
});

describe("httpUrl", () => {
    it.each(["http://example.com", "https://example.com", "https://example.com/a/b?x=1#y"])("accepts %s", (url) => {
        expect(ok(httpUrl, url)).toBe(true);
    });

    it.each([
        "javascript:alert(1)",
        "ftp://example.com",
        "data:text/html,<b>x</b>",
        "example.com",
        "//example.com",
        "",
    ])("rejects %j", (url) => {
        expect(ok(httpUrl, url)).toBe(false);
    });

    it("applies the 2048 character boundary: 2048 accepted, 2049 rejected", () => {
        const prefix = "https://a.com/";
        expect(ok(httpUrl, prefix + "a".repeat(2048 - prefix.length))).toBe(true);
        expect(ok(httpUrl, prefix + "a".repeat(2049 - prefix.length))).toBe(false);
    });
});

describe("repoName", () => {
    it.each(["a", "my-repo_1.0", ".github", "a".repeat(100)])("accepts %j", (value) => {
        expect(ok(repoName, value)).toBe(true);
    });

    it.each([".", "..", "", "a b", "a/b", "a\\b", "a?b", "a".repeat(101)])("rejects %j", (value) => {
        expect(ok(repoName, value)).toBe(false);
    });
});

describe("idList", () => {
    it("accepts an empty list (used to clear all links)", () => {
        expect(idList.parse([])).toEqual([]);
    });

    it("removes duplicates and keeps first-seen order", () => {
        const [a, b, c] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
        expect(idList.parse([c, a, c, b, a])).toEqual([c, a, b]);
    });

    it("applies the size boundary on the raw array: 200 accepted, 201 rejected", () => {
        const make = (n: number) => Array.from({ length: n }, () => crypto.randomUUID());
        expect(ok(idList, make(200))).toBe(true);
        expect(ok(idList, make(201))).toBe(false);
    });

    it("rejects a list that contains one invalid uuid", () => {
        expect(ok(idList, [crypto.randomUUID(), "nope"])).toBe(false);
    });
});

describe("bulletList", () => {
    const bullets = (n: number) => Array.from({ length: n }, (_, i) => `bullet ${i}`);

    it.each([
        [0, true],
        [1, true],
        [50, true],
        [51, false],
    ])("a list of %i bullets -> %s", (n, expected) => {
        expect(ok(bulletList, bullets(n))).toBe(expected);
    });

    it.each([
        [1000, true],
        [1001, false],
    ])("a bullet of %i characters -> %s", (length, expected) => {
        expect(ok(bulletList, ["a".repeat(length)])).toBe(expected);
    });

    it("rejects empty and whitespace-only bullets", () => {
        expect(ok(bulletList, [""])).toBe(false);
        expect(ok(bulletList, ["   "])).toBe(false);
    });

    it("trims each bullet", () => {
        expect(bulletList.parse(["  a  "])).toEqual(["a"]);
    });

    it("rejects non-array input", () => {
        expect(ok(bulletList, "a")).toBe(false);
    });
});

describe("atLeastOne", () => {
    const schema = atLeastOne(z.object({ a: z.string().nullable(), b: z.number() }).partial());

    it.each([
        [{}, false],
        [{ a: undefined }, false],
        [{ a: "x" }, true],
        [{ a: null }, true],
        [{ b: 0 }, true],
        [{ a: undefined, b: 1 }, true],
    ])("%j -> %s", (value, expected) => {
        expect(ok(schema, value)).toBe(expected);
    });

    it("reports the failure with the expected message", () => {
        const r = schema.safeParse({});
        expect(r.success).toBe(false);
        expect(r.error?.issues[0].message).toBe("Provide at least one field to update");
    });
});

describe("rangeOrdered (decision table: start present? end present? end >= start?)", () => {
    const check = rangeOrdered("start", "end");

    it.each([
        ["no start, no end", null, null, true],
        ["both undefined", undefined, undefined, true],
        ["start only", "2026-01-01", null, true],
        ["end only", null, "2026-01-01", true],
        ["empty-string start counts as missing", "", "2025-01-01", true],
        ["end equals start", "2026-01-01", "2026-01-01", true],
        ["end one day after start", "2026-01-01", "2026-01-02", true],
        ["end one day before start", "2026-01-02", "2026-01-01", false],
        ["end a year before start", "2026-01-01", "2025-01-01", false],
        ["crosses the year boundary correctly", "2025-12-31", "2026-01-01", true],
    ])("%s", (_label, start, end, expected) => {
        expect(check({ start, end })).toBe(expected);
    });
});
