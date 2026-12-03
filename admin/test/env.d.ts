import type { D1Migration } from "cloudflare:test";

declare global {
  namespace Cloudflare {
    interface Env {
      TEST_MIGRATIONS: D1Migration[]; // only exists in tests (admin/vitest.config.ts)
    }
  }
}
