import { z } from "zod";

const githubSchema = z.object({
    GITHUB_TOKEN: z.string().min(1),
    GITHUB_USERNAME: z.string().min(1),
});

export type GithubEnv = z.infer<typeof githubSchema>;

export function parseGithubEnv(raw: unknown): GithubEnv {
    return githubSchema.parse(raw);
}

const azureSchema = z.object({
    TENANT_ID: z.string().min(1),
    GRANT_TYPE: z.string().min(1),
    CLIENT_ID: z.string().min(1),
    CLIENT_SECRET: z.string().min(1),
    RESOURCE: z.string().min(1),
});

export type AzureEnv = z.infer<typeof azureSchema>;

export function parseAzureEnv(raw: unknown): AzureEnv {
    return azureSchema.parse(raw);
}

/**
 * Env khusus API portfolio. ADMIN_API_TOKEN sengaja opsional di sini:
 * route publik tetap jalan, sedangkan route admin fail-closed (503) lewat AdminGuard.
 */
const portfolioSchema = z.object({
    SUPABASE_URL: z.url(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
    ADMIN_API_TOKEN: z.string().optional(),
});

export type PortfolioEnv = z.infer<typeof portfolioSchema>;

export function parsePortfolioEnv(raw: unknown): PortfolioEnv {
    return portfolioSchema.parse(raw);
}
