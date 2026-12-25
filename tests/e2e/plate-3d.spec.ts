import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type Response } from "@playwright/test";
import { ONBOARDED_STATE } from "./support/auth";

/**
 * The 3D plate: three and the models only load when they should, the canvas is decorative and
 * the HTML remains the source of truth. Runs only in the desktop project (each test picks the
 * width) and with SwiftShader's WebGL in headless Chromium.
 */
test.use({
  launchOptions: { args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] },
});
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Só no desktop (cada teste escolhe a largura)");
});

const PLATE = "[data-plate-3d]";

/** Records the .glb files and the JavaScript chunks containing three (by content, not by name). */
function watchNetwork(page: Page) {
  const seen = { models: [] as string[], three: [] as string[] };
  page.on("response", async (response: Response) => {
    const url = response.url();
    if (url.endsWith(".glb")) seen.models.push(url);
    if (/\/_next\/static\/.*\.js$/.test(url)) {
      const body = await response.text().catch(() => "");
      if (body.includes("WebGLRenderer")) seen.three.push(url);
    }
  });
  return seen;
}

/** Console errors or uncaught exceptions. */
function watchConsole(page: Page) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
  ).toEqual([]);
}

test.describe("página inicial no telemóvel (390 px)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("não pede o three nem modelos", async ({ page }) => {
    const network = watchNetwork(page);
    const errors = watchConsole(page);
    await page.goto("/");
    await page.waitForLoadState("load");
    // Reach the sample day and give the browser time to go idle
    await page.getByText("Um dia de 160 g, assim").scrollIntoViewIfNeeded();
    await page.waitForTimeout(3000);
    await expect(page.locator(PLATE)).toHaveCount(0);
    expect(network.models).toEqual([]);
    expect(network.three).toEqual([]);
    expect(errors).toEqual([]);
  });
});

test.describe("páginas sem 3D (1440 px)", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  for (const path of ["/entrar", "/alimentos"]) {
    test(`${path} não pede o three nem modelos (nem nos prefetches dos links)`, async ({
      page,
    }) => {
      const network = watchNetwork(page);
      await page.goto(path);
      await page.waitForLoadState("load");
      await page.mouse.wheel(0, 2000);
      await page.waitForTimeout(2500);
      expect(network.models).toEqual([]);
      expect(network.three).toEqual([]);
    });
  }
});

test.describe("página inicial no desktop (1440 px)", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  for (const scheme of ["light", "dark"] as const) {
    test(`o prato aparece depois de carregar e enche até à meta (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      const network = watchNetwork(page);
      const errors = watchConsole(page);
      await page.goto("/");
      const plate = page.locator(PLATE);
      await expect(plate.locator("canvas")).toBeVisible({ timeout: 15_000 });
      await expect(plate).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
      // All the card's meals made it onto the plate
      await expect(plate).not.toHaveAttribute("data-pieces", "0");
      await expect(plate).toHaveAttribute("aria-hidden", "true");
      expect(network.three.length).toBeGreaterThan(0);
      expect(network.models.length).toBeGreaterThan(0);
      // The LCP is still the hero text
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoAxeViolations(page);
      expect(errors).toEqual([]);
    });
  }

  test("sem JavaScript, o hero lê-se e não há canvas", async ({ browser }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Começar agora" }).first()).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(0);
    await context.close();
  });
});

test.describe("a app sem 3D (1440 px)", () => {
  // The 3D plate lives only on the home page: the day and the food detail stay data-first
  test.use({ storageState: ONBOARDED_STATE, viewport: { width: 1440, height: 900 } });

  for (const path of ["/refeicoes", "/alimentos/ovo"]) {
    test(`${path} não pede o three nem modelos`, async ({ page }) => {
      const network = watchNetwork(page);
      await page.goto(path);
      await page.waitForLoadState("load");
      await page.waitForTimeout(2000);
      expect(network.models).toEqual([]);
      expect(network.three).toEqual([]);
      await expect(page.locator(PLATE)).toHaveCount(0);
    });
  }
});
