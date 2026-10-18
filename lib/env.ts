import { z } from "zod";

const schema = z.object({
    GITHUB_TOKEN: z.string().min(1),
    GITHUB_USERNAME: z.string().min(1),
    SUPABASE_URL: z.url(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
    JWT_SECRET: z.string().min(32),
    ALLOWED_ORIGINS: z.string().default(""),
    APP_ENV: z.enum(["development", "production"]).default("development"),
});

export type Env = z.infer<typeof schema>;

export function parseEnv(raw: unknown): Env {
    return schema.parse(raw);
}
