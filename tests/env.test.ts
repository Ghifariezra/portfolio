import { parseAzureEnv, parseEnv } from "@lib/env";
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

    it("does not require any Azure variable", () => {
        expect(() => parseEnv(valid)).not.toThrow();
    });
});

const validAzure = {
    TENANT_ID: "tenant",
    GRANT_TYPE: "client_credentials",
    CLIENT_ID: "cid",
    CLIENT_SECRET: "secret",
    RESOURCE: "https://manage.devcenter.microsoft.com",
};

describe("parseAzureEnv", () => {
    it("accepts a complete Azure env without any GitHub or Supabase variable", () => {
        expect(parseAzureEnv(validAzure)).toEqual(validAzure);
    });

    it.each(Object.keys(validAzure))("rejects an empty %s", (key) => {
        expect(() => parseAzureEnv({ ...validAzure, [key]: "" })).toThrow();
    });

    it.each(Object.keys(validAzure))("rejects a missing %s", (key) => {
        const { [key]: _omit, ...rest } = validAzure as Record<string, string>;
        expect(() => parseAzureEnv(rest)).toThrow();
    });

    it("drops variables that are not Azure's", () => {
        const parsed = parseAzureEnv({ ...validAzure, ...valid });
        expect(Object.keys(parsed).sort()).toEqual(Object.keys(validAzure).sort());
    });
});
