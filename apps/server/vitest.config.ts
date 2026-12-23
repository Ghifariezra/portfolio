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
    test: {
        include: ["tests/**/*.test.ts"],
        // file test berjalan paralel; batasi jumlah worker (satu worker = satu proses workerd)
        fileParallelism: true,
        maxWorkers: 4,
        // spy dari vi.spyOn dikembalikan otomatis sebelum tiap test, jadi mock tidak bocor antar test
        restoreMocks: true,
        testTimeout: 10_000,
    },
});
