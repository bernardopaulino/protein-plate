import { defineConfig, devices } from "@playwright/test";

const PORT = 8787;
// Better Auth only takes requests from its own address (signing out is one), so it gets this port's
const serve = `npx wrangler dev --port ${PORT} --var BETTER_AUTH_URL:http://localhost:${PORT} --log-level warn`;

/**
 * E2E against the local Worker (the same build that ships to production). In CI the build comes
 * from the previous job (PLAYWRIGHT_SKIP_BUILD=1); locally, the OpenNext build runs first.
 */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  // A single worker: logged-in tests share the setup user (and their day)
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "pt-PT",
    // No animations: motion and the CSS honor prefers-reduced-motion
    reducedMotion: "reduce",
    trace: "retain-on-failure",
  },
  projects: [
    // Signs in without Google (session in the local D1) and completes the form once
    { name: "setup", testMatch: /global.setup.ts/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, dependencies: ["setup"] },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, dependencies: ["setup"] },
  ],
  webServer: {
    command: process.env.PLAYWRIGHT_SKIP_BUILD
      ? serve
      : `npx opennextjs-cloudflare build && ${serve}`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
});
