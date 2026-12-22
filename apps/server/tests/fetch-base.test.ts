import { Fetch, type FetchFn } from "@lib/core/fetch";
import { describe, expect, it, vi } from "vitest";

/** Exposes the protected helpers of Fetch so they can be tested directly. */
class Probe extends Fetch {
    doGet(url: string | URL, headers?: Record<string, string>) {
        return this.get(url, headers);
    }
    doPost(url: string | URL, body: unknown, headers?: Record<string, string>) {
        return this.post(url, body, headers);
    }
    doPostForm(url: string | URL, form: URLSearchParams, headers?: Record<string, string>) {
        return this.postForm(url, form, headers);
    }
    doJson<T>(res: Response) {
        return this.json<T>(res);
    }
}

function build() {
    const fetchFn = vi.fn<FetchFn>(async () => new Response("{}"));
    return { fetchFn, probe: new Probe(fetchFn) };
}

const lastCall = (fetchFn: ReturnType<typeof build>["fetchFn"]) => {
    const [url, init] = fetchFn.mock.calls[0];
    return { url: String(url), init: init as RequestInit, headers: (init?.headers ?? {}) as Record<string, string> };
};

describe("Fetch.get", () => {
    it("sends a GET with no body and no Content-Type", async () => {
        const { fetchFn, probe } = build();
        await probe.doGet("https://api.test/x");

        const { url, init, headers } = lastCall(fetchFn);
        expect(url).toBe("https://api.test/x");
        expect(init.method).toBe("GET");
        expect(init.body).toBeUndefined();
        expect(headers["Content-Type"]).toBeUndefined();
    });

    it("forwards custom headers", async () => {
        const { fetchFn, probe } = build();
        await probe.doGet("https://api.test/x", { Authorization: "Bearer t", Accept: "application/json" });

        expect(lastCall(fetchFn).headers).toEqual({ Authorization: "Bearer t", Accept: "application/json" });
    });

    it("accepts a URL object and converts it to a string", async () => {
        const { fetchFn, probe } = build();
        await probe.doGet(new URL("https://api.test/path?a=1"));

        expect(lastCall(fetchFn).url).toBe("https://api.test/path?a=1");
    });
});

describe("Fetch.post (decision table: body present? custom Content-Type?)", () => {
    it("serialises an object as JSON and sets the JSON Content-Type", async () => {
        const { fetchFn, probe } = build();
        await probe.doPost("https://api.test/x", { a: 1 });

        const { init, headers } = lastCall(fetchFn);
        expect(init.method).toBe("POST");
        expect(init.body).toBe('{"a":1}');
        expect(headers["Content-Type"]).toBe("application/json");
    });

    it("sends no body and no Content-Type when the body is undefined", async () => {
        const { fetchFn, probe } = build();
        await probe.doPost("https://api.test/x", undefined);

        const { init, headers } = lastCall(fetchFn);
        expect(init.body).toBeUndefined();
        expect(headers["Content-Type"]).toBeUndefined();
    });

    it.each([
        ["null", null, "null"],
        ["zero", 0, "0"],
        ["false", false, "false"],
        ["an empty string", "", '""'],
        ["an empty array", [], "[]"],
    ])("treats %s as a real body (only undefined means 'no body')", async (_label, body, expected) => {
        const { fetchFn, probe } = build();
        await probe.doPost("https://api.test/x", body);

        const { init, headers } = lastCall(fetchFn);
        expect(init.body).toBe(expected);
        expect(headers["Content-Type"]).toBe("application/json");
    });

    it("lets a caller header override the default Content-Type", async () => {
        const { fetchFn, probe } = build();
        await probe.doPost("https://api.test/x", { a: 1 }, { "Content-Type": "application/vnd.api+json" });

        expect(lastCall(fetchFn).headers["Content-Type"]).toBe("application/vnd.api+json");
    });

    it("keeps extra headers next to the Content-Type", async () => {
        const { fetchFn, probe } = build();
        await probe.doPost("https://api.test/x", {}, { Authorization: "Bearer t" });

        expect(lastCall(fetchFn).headers).toEqual({ "Content-Type": "application/json", Authorization: "Bearer t" });
    });
});

describe("Fetch.postForm", () => {
    it("sends a form-encoded body with the form Content-Type", async () => {
        const { fetchFn, probe } = build();
        await probe.doPostForm("https://login.test/token", new URLSearchParams({ a: "1", b: "x y" }));

        const { init, headers } = lastCall(fetchFn);
        expect(init.method).toBe("POST");
        expect(headers["Content-Type"]).toBe("application/x-www-form-urlencoded");
        expect(init.body).toBe("a=1&b=x+y");
    });

    it("percent-encodes reserved characters", async () => {
        const { fetchFn, probe } = build();
        await probe.doPostForm("https://login.test/token", new URLSearchParams({ secret: "a&b=c" }));

        expect(lastCall(fetchFn).init.body).toBe("secret=a%26b%3Dc");
    });

    it("sends an empty body for an empty form", async () => {
        const { fetchFn, probe } = build();
        await probe.doPostForm("https://login.test/token", new URLSearchParams());

        expect(lastCall(fetchFn).init.body).toBe("");
    });

    it("merges extra headers", async () => {
        const { fetchFn, probe } = build();
        await probe.doPostForm("https://login.test/token", new URLSearchParams(), { Accept: "application/json" });

        expect(lastCall(fetchFn).headers).toEqual({
            "Content-Type": "application/x-www-form-urlencoded",
            Accept: "application/json",
        });
    });
});

describe("Fetch.json", () => {
    it("parses a JSON response", async () => {
        const { probe } = build();
        expect(await probe.doJson<{ a: number }>(new Response('{"a":1}'))).toEqual({ a: 1 });
    });

    it("rejects when the body is not valid JSON", async () => {
        const { probe } = build();
        await expect(probe.doJson(new Response("<html>"))).rejects.toThrow();
    });
});

describe("Fetch default transport", () => {
    it("falls back to the global fetch, resolved at call time", async () => {
        const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}"));

        await new Probe().doGet("https://api.test/x");

        expect(spy).toHaveBeenCalledOnce();
        expect(String(spy.mock.calls[0][0])).toBe("https://api.test/x");
    });

    it("uses the injected function instead of the global fetch", async () => {
        const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}"));
        const { probe, fetchFn } = build();

        await probe.doGet("https://api.test/x");

        expect(fetchFn).toHaveBeenCalledOnce();
        expect(spy).not.toHaveBeenCalled();
    });

    it("propagates network errors", async () => {
        const fetchFn = vi.fn<FetchFn>(async () => {
            throw new TypeError("network down");
        });

        await expect(new Probe(fetchFn).doGet("https://api.test/x")).rejects.toThrow("network down");
    });
});
