import { parseEnv } from "@lib/env";
import { describe, expect, it } from "vitest";

const valid = {
    GITHUB_TOKEN: "t",
    GITHUB_USERNAME: "Ghifariezra",
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "k",
    JWT_SECRET: "x".repeat(32),
};

describe("parseEnv", () => {
    it("accepts a complete env and applies defaults", () => {
        const env = parseEnv(valid);
        expect(env.ALLOWED_ORIGINS).toBe("");
        expect(env.APP_ENV).toBe("development");
    });

    it("rejects an empty GITHUB_TOKEN", () => {
        expect(() => parseEnv({ ...valid, GITHUB_TOKEN: "" })).toThrow();
    });

    it("rejects a SUPABASE_URL that is not a URL", () => {
        expect(() => parseEnv({ ...valid, SUPABASE_URL: "not-a-url" })).toThrow();
    });

    it("applies the JWT_SECRET boundary: 31 chars rejected, 32 accepted", () => {
        expect(() => parseEnv({ ...valid, JWT_SECRET: "x".repeat(31) })).toThrow();
        expect(() => parseEnv({ ...valid, JWT_SECRET: "x".repeat(32) })).not.toThrow();
    });

    it("rejects an unknown APP_ENV value", () => {
        expect(() => parseEnv({ ...valid, APP_ENV: "staging" })).toThrow();
    });
});
