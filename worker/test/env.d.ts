/// <reference types="@cloudflare/vitest-plugin/types" />

declare module "cloudflare:test" {
  interface ProvidedEnv extends CloudflareBindings {
    TEST_MIGRATIONS: D1Migration[];
    POS_API_KEY: string;
  }
}
