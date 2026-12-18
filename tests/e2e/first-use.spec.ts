import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator } from "@playwright/test";
import { ONBOARDED_STATE, completeOnboarding, signIn } from "./support/auth";
import { closeMeal, mealRow, openMeal } from "./support/day";

test("sem sessão, a app pede para entrar e volta depois", async ({ page }) => {
  await page.goto("/o-meu-dia");
  await expect(page).toHaveURL(/\/entrar\?next=%2Fo-meu-dia$/);
  await expect(page.getByRole("heading", { name: "Entra para começar" })).toBeVisible();
  // The home page and the catalog stay public
  await page.goto("/alimentos");
  await expect(page).toHaveURL(/\/alimentos$/);
});

/**
 * MVP success criterion: after signing in, a new user reaches a day that hits the target, with
 * the foods they like, in under 2 minutes.
 */
test("primeira utilização: entrar → formulário de boas-vindas → um dia que atinge a meta", async ({
  context,
  page,
  baseURL,
}) => {
  await signIn(context, baseURL!, "primeira@protein-plate.local", { fresh: true });
  const started = Date.now();
  await page.goto("/o-meu-dia");
  // Until the form is completed, the app sends the user there first
  await expect(page).toHaveURL(/\/comecar$/);
  await completeOnboarding(page);

  for (const meal of ["Pequeno-almoço", "Almoço", "Lanche", "Jantar"]) {
    await expect(mealRow(page, meal)).toBeVisible();
  }
  expect(Date.now() - started).toBeLessThan(120_000);
  // Once completed, /comecar no longer shows up
  await page.goto("/comecar");
  await expect(page).toHaveURL(/\/o-meu-dia$/);
});

test("o dia vive na conta: as mudanças ficam depois de recarregar e noutro browser", async ({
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
  await expect(page.getByText("Guardado na tua conta.")).toBeVisible();

  await page.reload();
  await expect(firstRow(await openMeal(page, "Pequeno-almoço"))).toHaveText(after);

  // Another browser (with nothing stored locally) sees the same day
  const other = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  await signIn(other, baseURL!, email);
  const second = await other.newPage();
  await second.goto("/o-meu-dia");
  await expect(firstRow(await openMeal(second, "Pequeno-almoço"))).toHaveText(after);
  await other.close();
});

test("adicionar ao meu dia a partir do catálogo", async ({ context, page, baseURL }) => {
  // Without a session, it explains that signing in is required
  await page.goto("/alimentos/skyr-natural");
  await expect(page.getByRole("link", { name: "Entrar", exact: true })).toBeVisible();

  await signIn(context, baseURL!, "catalogo@protein-plate.local", { fresh: true });
  await completeOnboarding(page);
  await page.goto("/alimentos/skyr-natural");
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  const added = page.getByText(/^Adicionado a /);
  await expect(added).toBeVisible();
  const meal = /^Adicionado a (.+)\.$/.exec(await added.innerText())?.[1] ?? "";
  await page.getByRole("link", { name: "Ver o meu dia" }).click();
  const open = await openMeal(page, meal);
  await expect(open.getByRole("link", { name: "Skyr natural" })).toBeVisible();
});

test.describe("com o plano feito", () => {
  test.use({ storageState: ONBOARDED_STATE });

  test("ajustar o dia: tirar porções mostra o que falta e uma sugestão fecha a meta", async ({
    page,
  }) => {
    await page.goto("/o-meu-dia");
    await expect(page.getByRole("heading", { name: "O meu dia" })).toBeVisible();
    const close = page.getByRole("region", { name: "Para fechar a meta" });

    // Remove foods from lunch until protein falls short
    const lunch = await openMeal(page, "Almoço");
    const decrease = lunch.getByRole("button", { name: /^(Menos meia porção|Tirar) / }).first();
    const missing = page
      .getByText(/^Faltam? \d+ g\.$/)
      .filter({ visible: true })
      .first();
    for (let i = 0; i < 12 && !(await missing.isVisible()); i++) {
      if (!(await decrease.isVisible())) break;
      await decrease.click();
    }
    await expect(missing).toBeVisible();

    // With the suggestions visible, axe passes too (each one's name starts with the visible text)
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(axe.violations.map((v) => v.id)).toEqual([]);
    // Even with long names, the suggestions do not overflow the screen width
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);

    // A one-tap suggestion closes the gap to the target
    await closeMeal(page);
    await close.getByRole("button").first().click();
    await expect(
      page
        .getByText(/Meta atingida/)
        .filter({ visible: true })
        .first(),
    ).toBeVisible();
  });

  test("calorias: desligadas por defeito, ligam-se no dia e ficam na conta", async ({ page }) => {
    await page.goto("/o-meu-dia");
    const toggle = page.getByRole("switch", { name: "Calorias" });
    const dayKcal = page.getByText(/^≈ [\d\s.,]+ kcal com estes alimentos$/);
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await expect(dayKcal).toHaveCount(0);

    const savedOn = page.waitForResponse(
      (r) => r.request().method() === "POST" && new URL(r.url()).pathname === "/o-meu-dia",
    );
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await savedOn;
    // The compact header (mobile) and the side column (desktop) each have one; only one shows
    await expect(dayKcal.filter({ visible: true })).toBeVisible();
    const lunch = await openMeal(page, "Almoço");
    await expect(lunch.getByText(/^≈ [\d\s.,]+ kcal$/).first()).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);
    await closeMeal(page);

    // It is saved to the account: after reloading it stays on; turned off again for the other tests
    await page.reload();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    // The switch flips on screen right away; wait for the Server Action to save before reloading
    const saved = page.waitForResponse(
      (r) => r.request().method() === "POST" && new URL(r.url()).pathname === "/o-meu-dia",
    );
    await toggle.click();
    await expect(dayKcal).toHaveCount(0);
    await saved;
    await page.reload();
    await expect(toggle).toHaveAttribute("aria-checked", "false");
  });

  test("as preferências abrem o mesmo formulário com o que está guardado", async ({ page }) => {
    await page.goto("/conta");
    await page.getByRole("link", { name: /As minhas preferências/ }).click();
    await expect(page).toHaveURL(/\/conta\/preferencias$/);
    // The form was filled in without consent: only the goal (160 g) was saved, never the weight
    await expect(page.getByRole("heading", { name: "Qual é a tua meta?" })).toBeVisible();
    await expect(page.getByLabel("Meta diária")).toHaveValue("160");
    await expect(page.getByText("Passo 1 de 6")).toBeVisible();
  });
});

test("catálogo: grupos, snack sem preparação com mais proteína e pesquisa", async ({ page }) => {
  await page.goto("/alimentos");
  await page.getByLabel("Refeição").selectOption({ label: "Lanche" });
  await page.getByLabel("Preparação").selectOption({ label: "Sem preparação" });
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
