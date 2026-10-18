import { fileURLToPath } from "node:url";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
    resolve: {
        alias: { "@lib": fileURLToPath(new URL("./lib", import.meta.url)) },
    },
    plugins: [
        cloudflareTest({
            wrangler: { configPath: "./wrangler.jsonc" },
            miniflare: {
                bindings: {
                    GITHUB_TOKEN: "test-token",
                    GITHUB_USERNAME: "test-user",
                    APP_ENV: "development",
                },
            },
        }),
    ],
});
