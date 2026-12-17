import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig(async () => {
  const migrations = await readD1Migrations(path.join(import.meta.dirname, "worker", "migrations"));

  return defineConfig({
    plugins: [
      cloudflareTest({
        wrangler: { configPath: "./wrangler.jsonc" },
        miniflare: {
          bindings: { TEST_MIGRATIONS: migrations, POS_API_KEY: "test-pos-key" },
        },
      }),
    ],
    test: {
      include: ["worker/test/**/*.spec.ts"],
      setupFiles: ["./worker/test/apply-migrations.ts"],
      // PBKDF2 runs inside workerd; 5s is tight when the machine is busy.
      testTimeout: 30_000,
    },
  });
});
