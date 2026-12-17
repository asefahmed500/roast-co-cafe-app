import { applyD1Migrations, env } from "cloudflare:test";
import { beforeAll } from "vitest";

// TEST_MIGRATIONS is injected by vitest.config.mts through miniflare bindings.
type Migration = { name: string; queries: string[] };
const testEnv = env as unknown as { DB: D1Database; TEST_MIGRATIONS: Migration[] };

beforeAll(async () => {
  await applyD1Migrations(testEnv.DB, testEnv.TEST_MIGRATIONS);
});
