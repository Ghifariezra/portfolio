import { z } from "zod";

const envSchema = z.object({
	// Supabase
	SUPABASE_URL: z.url("SUPABASE_URL must be a valid URL"),
	SUPABASE_SERVICE_ROLE_KEY: z
		.string()
		.min(1, "SUPABASE_SERVICE_ROLE_KEY is required"),

	// JWT
	JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),

	// App
	APP_ENV: z
		.enum(["development", "staging", "production"])
		.default("development"),
	ALLOWED_ORIGINS: z
		.string()
		.optional()
		.transform((val) => (val ? val.split(",").map((s) => s.trim()) : ["*"])),

	// Microsoft OAuth / Analytics
	TENANT_ID: z.string().min(1, "TENANT_ID is required"),
	GRANT_TYPE: z.string().min(1, "GRANT_TYPE is required"),
	CLIENT_ID: z.string().min(1, "CLIENT_ID is required"),
	CLIENT_SECRET: z.string().min(1, "CLIENT_SECRET is required"),
	RESOURCE: z.string().min(1, "RESOURCE is required"),

	// GitHub
	GITHUB_TOKEN: z.string().min(1, "GITHUB_TOKEN is required"),
	GITHUB_USERNAME: z.string().min(1, "GITHUB_USERNAME is required"),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Validates Cloudflare Workers environment bindings.
 * Call once at request-time inside the Hono app handler.
 */
export function validateEnv(raw: unknown): Env {
	const result = envSchema.safeParse(raw);

	if (!result.success) {
		const issues = result.error.issues
			.map((i) => `  • ${i.path.join(".")}: ${i.message}`)
			.join("\n");
		throw new Error(`❌ Invalid environment variables:\n${issues}`);
	}

	return result.data;
}

/**
 * Type-safe env accessor helper — use inside request handlers only.
 */
export function getEnv(c: { env: unknown }): Env {
	return validateEnv(c.env);
}
