import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// The app modules (domain, catalog) are imported by "@/", as in admin/tsconfig.json and wrangler
const src = fileURLToPath(new URL("../src", import.meta.url).href);

// Back office tests, in the Workers runtime with the admin config and a real local D1 (run from the
// repo root: npm run admin:test), as in Rejection Quest. The app's migrations are applied before
// each file (test/apply-migrations.ts); each file has its own database
export default defineConfig(async () => {
  const migrations = await readD1Migrations("./migrations");
  return {
    resolve: { alias: { "@/": `${src}/` } },
    plugins: [
      cloudflareTest({
        wrangler: { configPath: "./admin/wrangler.jsonc" },
        miniflare: { bindings: { TEST_MIGRATIONS: migrations } },
      }),
    ],
    test: {
      include: ["admin/test/**/*.test.ts"],
      setupFiles: ["./admin/test/apply-migrations.ts"],
    },
  };
});
