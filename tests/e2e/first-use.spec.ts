import AxeBuilder from "@axe-core/playwright";
import { setTimeout as sleep } from "node:timers/promises";
import { expect, test, type Locator, type Request } from "@playwright/test";
import { ONBOARDED_STATE, REACHES, completeOnboarding, signIn } from "./support/auth";
import { expectSaved, mealRow, openMeal, toggleKcal } from "./support/meals";

test("sem sessão, a app pede para entrar e volta depois", async ({ page }) => {
  await page.goto("/refeicoes");
  await expect(page).toHaveURL(/\/entrar\?next=%2Frefeicoes$/);
  await expect(page.getByRole("heading", { name: "Entra para começar" })).toBeVisible();
  // The home page and the catalog stay public
  await page.goto("/alimentos");
  await expect(page).toHaveURL(/\/alimentos$/);
});

/**
 * MVP success criterion: after signing in, a new user reaches meals that add up to the target, with
 * the foods they like, in under 2 minutes.
 */
test("primeira utilização: entrar → formulário de boas-vindas → refeições que chegam à meta", async ({
  context,
  page,
  baseURL,
}) => {
  await signIn(context, baseURL!, "primeira@protein-plate.local", { fresh: true });
  const started = Date.now();
  await page.goto("/refeicoes");
  // Until the form is completed, the app sends the user there first
  await expect(page).toHaveURL(/\/comecar$/);
  await completeOnboarding(page);

  for (const meal of ["Pequeno-almoço", "Almoço", "Lanche", "Jantar"]) {
    await expect(mealRow(page, meal)).toBeVisible();
  }
  expect(Date.now() - started).toBeLessThan(120_000);
  // The form is over: going somewhere else right away, nothing brings the person back
  await page.getByRole("link", { name: "Perfil" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/conta$/);
  await sleep(1500);
  await expect(page).toHaveURL(/\/conta$/);
  // Once completed, /comecar no longer shows up
  await page.goto("/comecar");
  await expect(page).toHaveURL(/\/refeicoes$/);
});

test("as refeições vivem na conta: as mudanças ficam depois de recarregar e noutro browser", async ({
  browser,
  context,
  page,
  baseURL,
}) => {
  // Two new sessions (subprocesses) and the whole form: a long flow, so more time
  test.setTimeout(60_000);
  const email = "guardar@protein-plate.local";
  await signIn(context, baseURL!, email, { fresh: true });
  await completeOnboarding(page);

  const firstRow = (meal: Locator) => meal.getByRole("listitem").first().locator("p").nth(1);
  const breakfast = await openMeal(page, "Pequeno-almoço");
  const before = await firstRow(breakfast).innerText();
  await breakfast
    .getByRole("button", { name: /^Mais meia porção/ })
    .first()
    .click();
  await expect(firstRow(breakfast)).not.toHaveText(before);
  const after = await firstRow(breakfast).innerText();
  // Saving is silent: it is only announced
  await expect(page.getByRole("status").filter({ hasText: "Guardado na tua conta." })).toHaveCount(
    1,
  );

  await page.reload();
  await expect(firstRow(await openMeal(page, "Pequeno-almoço"))).toHaveText(after);

  // "Back" from another page shows the meals as they are now, not as they were first loaded
  await breakfast
    .getByRole("button", { name: /^Menos meia porção/ })
    .first()
    .click();
  await expect(firstRow(breakfast)).toHaveText(before);
  // The hardest moment for it: the change is saved on leaving, and that page still waits for
  // another answer (held here) when the person goes back
  const saves = (request: Request) =>
    request.method() === "POST" && Boolean(request.postData()?.includes('"revision"'));
  await page.route("**/alimentos/**", async (route) => {
    const request = route.request();
    if (request.method() === "POST" && !saves(request)) await sleep(1000);
    await route.continue();
  });
  const saved = page.waitForResponse((r) => saves(r.request()));
  await breakfast.getByRole("link").first().click();
  await expect(page).toHaveURL(/\/alimentos\//);
  await saved;
  await page.goBack();
  await expect(firstRow(await openMeal(page, "Pequeno-almoço"))).toHaveText(before);
  await page.unrouteAll({ behavior: "ignoreErrors" });

  // Another browser (with nothing stored locally) sees the same meals
  const other = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  await signIn(other, baseURL!, email);
  const second = await other.newPage();
  await second.goto("/refeicoes");
  await expect(firstRow(await openMeal(second, "Pequeno-almoço"))).toHaveText(before);
  await other.close();
});

test("adicionar a uma refeição a partir do catálogo", async ({ context, page, baseURL }) => {
  // Without a session, it explains that signing in is required
  await page.goto("/alimentos/skyr-natural");
  await expect(page.getByRole("link", { name: "Entrar para adicionar" })).toBeVisible();

  await signIn(context, baseURL!, "catalogo@protein-plate.local", { fresh: true });
  await completeOnboarding(page);
  await page.goto("/alimentos/skyr-natural");
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  const added = page.getByText(/^Adicionado a /);
  await expect(added).toBeVisible();
  const meal = /^Adicionado a (.+)\.$/.exec(await added.innerText())?.[1] ?? "";
  await page.getByRole("link", { name: "Ver refeições" }).click();
  const open = await openMeal(page, meal);
  await expect(open.getByRole("link", { name: "Skyr natural" })).toBeVisible();
});

test.describe("com o plano feito", () => {
  test.use({ storageState: ONBOARDED_STATE });

  test("ajustar uma refeição: a frase e a linha dizem o que falta, sem nada saltar", async ({
    page,
  }) => {
    await page.goto("/refeicoes");
    await expect(page.getByRole("heading", { name: "O que vais comer?" })).toBeVisible();
    await expect(page.getByText(REACHES)).toBeVisible();

    // Remove foods from lunch until protein falls short
    const lunch = await openMeal(page, "Almoço");
    const row = mealRow(page, "Almoço");
    const top = (await row.boundingBox())?.y;
    const decrease = lunch.getByRole("button", { name: /^(Menos meia porção|Tirar) / }).first();
    const short = page.getByText(
      /^As \d refeições juntas dão \d+\sg dos teus \d+\sg de proteína\.$/,
    );
    for (let i = 0; i < 12 && !(await short.isVisible()); i++) {
      if (!(await decrease.isVisible())) break;
      await decrease.click();
    }
    await expect(short).toBeVisible();
    await expect(row).toContainText(/faltam? \d+ g/);
    // What was being tapped stayed where it was
    expect((await row.boundingBox())?.y).toBe(top);

    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(axe.violations.map((v) => v.id)).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);

    // New example foods (it asks first, because these are the person's own by now)
    await page.getByRole("button", { name: "Opções", exact: true }).click();
    await page.getByRole("button", { name: "Começar com outros alimentos" }).click();
    await page.getByRole("button", { name: "Sim, trocar" }).click();
    await expect(page.getByText(REACHES)).toBeVisible();
    // Saved before leaving: the account is shared with the tests that come next
    await expectSaved(page);
  });

  test("calorias: desligadas por defeito, ligam-se nas opções e ficam na conta", async ({
    page,
  }) => {
    await page.goto("/refeicoes");
    const totalKcal = page.getByText(/^≈ [\d\s.,]+ kcal ao todo$/);
    await expect(totalKcal).toHaveCount(0);

    await toggleKcal(page, true);
    await expect(totalKcal).toBeVisible();
    const lunch = await openMeal(page, "Almoço");
    await expect(lunch.getByText(/^≈ [\d\s.,]+ kcal$/).first()).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);

    // It is saved to the account: after reloading it stays on; turned off again for the other tests
    await page.reload();
    await expect(totalKcal).toBeVisible();
    await toggleKcal(page, false);
    await expect(totalKcal).toHaveCount(0);
    await page.reload();
    await expect(mealRow(page, "Almoço")).toBeVisible();
    await expect(totalKcal).toHaveCount(0);
  });
});

test("alimento com mais de uma porção: o número e o que se adiciona seguem a escolhida", async ({
  page,
}) => {
  await page.goto("/alimentos/ovo");
  const main = page.getByRole("main");
  await expect(main.getByText("1 ovo médio · 50 g")).toBeVisible();
  await expect(main.getByText("6,3")).toBeVisible();
  await main.getByRole("radio", { name: "2 ovos" }).click();
  await expect(main.getByText("2 ovos · 100 g")).toBeVisible();
  await expect(main.getByText("6,3")).toHaveCount(0);
  // Most foods have a single portion: nothing to choose
  await page.goto("/alimentos/skyr-natural");
  await expect(main.getByRole("radio")).toHaveCount(0);
});

test("catálogo: grupos e pesquisa", async ({ page }) => {
  await page.goto("/alimentos");
  await page.getByRole("radio", { name: /^Proteína/ }).click();
  // Grouped by subgroup, highest protein first
  const first = page.getByRole("region").first().getByRole("link").first();
  await expect(first).toBeVisible();

  // Search looks through everything
  await page.getByLabel("Procurar").fill("skyr");
  await expect(
    page.getByRole("list", { name: "Resultados da pesquisa" }).getByRole("link"),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Limpar a pesquisa" }).click();

  await first.click();
  await expect(page).toHaveURL(/\/alimentos\/[a-z0-9-]+$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
