import { parseAzureEnv, parseGithubEnv, parsePortfolioEnv } from "@lib/env";
import { describe, expect, it } from "vitest";

const validGithub = { GITHUB_TOKEN: "t", GITHUB_USERNAME: "Ghifariezra" };

describe("parseGithubEnv", () => {
    it("accepts the two GitHub variables and nothing else", () => {
        expect(parseGithubEnv(validGithub)).toEqual(validGithub);
    });

    it("does not require Supabase, JWT, or Azure variables", () => {
        expect(() => parseGithubEnv(validGithub)).not.toThrow();
    });

    it.each(Object.keys(validGithub))("rejects an empty %s", (key) => {
        expect(() => parseGithubEnv({ ...validGithub, [key]: "" })).toThrow();
    });

    it.each(Object.keys(validGithub))("rejects a missing %s", (key) => {
        const { [key]: _omit, ...rest } = validGithub as Record<string, string>;
        expect(() => parseGithubEnv(rest)).toThrow();
    });

    it("applies the length boundary: 0 characters rejected, 1 accepted", () => {
        expect(() => parseGithubEnv({ ...validGithub, GITHUB_TOKEN: "" })).toThrow();
        expect(() => parseGithubEnv({ ...validGithub, GITHUB_TOKEN: "x" })).not.toThrow();
    });

    it("drops variables that are not GitHub's", () => {
        const parsed = parseGithubEnv({ ...validGithub, SUPABASE_URL: "https://example.supabase.co" });
        expect(Object.keys(parsed).sort()).toEqual(Object.keys(validGithub).sort());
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
        const parsed = parseAzureEnv({ ...validAzure, ...validGithub });
        expect(Object.keys(parsed).sort()).toEqual(Object.keys(validAzure).sort());
    });
});

const validPortfolio = {
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "k",
    ADMIN_API_TOKEN: "t".repeat(24),
};

describe("parsePortfolioEnv", () => {
    it("accepts a complete env", () => {
        expect(parsePortfolioEnv(validPortfolio)).toEqual(validPortfolio);
    });

    it("keeps ADMIN_API_TOKEN optional so public routes still work (admin fails closed elsewhere)", () => {
        const { ADMIN_API_TOKEN: _omit, ...withoutToken } = validPortfolio;
        expect(() => parsePortfolioEnv(withoutToken)).not.toThrow();
    });

    it("rejects a SUPABASE_URL that is not a URL", () => {
        expect(() => parsePortfolioEnv({ ...validPortfolio, SUPABASE_URL: "not-a-url" })).toThrow();
    });

    it("rejects an empty SUPABASE_SERVICE_ROLE_KEY", () => {
        expect(() => parsePortfolioEnv({ ...validPortfolio, SUPABASE_SERVICE_ROLE_KEY: "" })).toThrow();
    });

    it("does not enforce the token length (that is AdminGuard's job)", () => {
        expect(() => parsePortfolioEnv({ ...validPortfolio, ADMIN_API_TOKEN: "short" })).not.toThrow();
    });
});
