import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
    plugins: [
        cloudflareTest({
            wrangler: { configPath: "./wrangler.jsonc" },
            miniflare: {
                // nilai palsu, supaya test tidak bergantung pada secret asli
                bindings: {
                    GITHUB_TOKEN: "test-token",
                    GITHUB_USERNAME: "test-user",
                    APP_ENV: "development",
                },
            },
        }),
    ],
});