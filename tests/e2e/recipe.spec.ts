import { expect, test } from "@playwright/test";
import { ONBOARDED_STATE, completeOnboarding, signIn } from "./support/auth";
import { openMeal } from "./support/day";

test.use({ storageState: ONBOARDED_STATE });

test("gerar uma receita (modelo simulado) a partir de uma refeição do dia", async ({ page }) => {
  await page.goto("/o-meu-dia");
  await expect(page.getByRole("heading", { name: "O meu dia" })).toBeVisible();

  // Lunch in the example day has at least two foods, so it can become a recipe
  const meal = await openMeal(page, "Almoço");
  await meal.getByRole("link", { name: "Cozinhar isto" }).click();
  await expect(page).toHaveURL(/\/receitas\/nova\?/);
  await expect(page.getByRole("heading", { name: "Nova receita" })).toBeVisible();

  const submit = page.getByRole("button", { name: "Gerar receita" });
  await expect(submit).toBeEnabled();
  await submit.click();

  await expect(page).toHaveURL(/\/receitas\/[0-9a-zA-Z]{10}$/, { timeout: 20_000 });
  await expect(page.getByText("por dose").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ingredientes" })).toBeVisible();
  await expect(page.getByText(/Gerada por IA/)).toBeVisible();

  // The recipe page opens without an account and has a long public cache
  const response = await page.request.get(page.url(), { headers: { cookie: "" } });
  expect(response.headers()["cache-control"]).toContain("public");
});

test.describe("conta própria (o limite é de 5 receitas por minuto por conta)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("gerar sem escolher alimentos e depois com alimentos escolhidos por grupos", async ({
    context,
    page,
    baseURL,
  }, testInfo) => {
    await signIn(context, baseURL!, `receitas-${testInfo.project.name}@protein-plate.local`, {
      fresh: true,
    });
    await completeOnboarding(page);

    // Without choosing anything: the app picks the base
    await page.goto("/receitas/nova");
    await expect(page.getByRole("heading", { name: "Nova receita" })).toBeVisible();
    await page.getByRole("button", { name: "Gerar receita" }).click();
    await expect(page).toHaveURL(/\/receitas\/[0-9a-zA-Z]{10}$/, { timeout: 20_000 });
    await expect(page.getByRole("heading", { name: "Ingredientes" })).toBeVisible();

    // The recipe goes into the day, becomes a favorite and shows up in the recipe book
    const title = (await page.getByRole("heading", { level: 1 }).innerText()).trim();
    // The id (from the URL) identifies this recipe even if the account has another one with the
    // same title
    const recipeId = new URL(page.url()).pathname.split("/").at(-1)!;
    await page.getByLabel("Em que refeição").selectOption({ label: "Jantar" });
    await page.getByRole("button", { name: "Pôr no meu dia" }).click();
    await expect(page.getByText("Feito: Jantar atualizado no teu dia.")).toBeVisible();
    await page.getByRole("button", { name: "Marcar como favorita" }).click();
    await expect(page.getByRole("button", { name: "Favorita" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.goto("/o-meu-dia");
    await expect(
      (await openMeal(page, "Jantar")).getByRole("link", { name: `Receita: ${title}` }),
    ).toBeVisible();
    await page.goto("/receitas");
    // The book opens on the saved ones (there is one); the recent ones are in the other tab
    await expect(page.getByRole("tab", { name: /^Guardadas/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    const panel = page.getByRole("tabpanel");
    const link = panel.locator(`a[href$="/receitas/${recipeId}"]`);
    await expect(link).toBeVisible();
    await expect(link).toContainText(title);
    await expect(
      panel
        .getByRole("listitem")
        .filter({ has: page.locator(`a[href$="/receitas/${recipeId}"]`) })
        .getByRole("button", { name: `Tirar ${title} das favoritas` }),
    ).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("tab", { name: /^Recentes/ }).click();
    await expect(panel.locator(`a[href$="/receitas/${recipeId}"]`)).toBeVisible();

    // With a food chosen through the groups
    await page.goto("/receitas/nova");
    // One tap is enough for a recipe: everything else is under "Mais opções"
    await page.getByRole("button", { name: /^Mais opções/ }).click();
    await page.getByRole("button", { name: "Quero usar alimentos que tenho" }).click();
    // Opens at breakfast (a light meal): the picker only shows light-meal foods
    await expect(page.getByText(/Como é uma refeição leve/)).toBeVisible();
    // Broccoli is a main-plate food: at dinner
    await page
      .getByRole("group", { name: "Refeição" })
      .getByRole("button", { name: /^Jantar/ })
      .click();
    await expect(page.getByText(/Como é uma refeição leve/)).toBeHidden();
    await page.getByRole("radio", { name: /^Legumes/ }).click();
    await page.getByRole("button", { name: /^Brócolos e couves/ }).click();
    await page
      .getByRole("list", { name: "Brócolos e couves" })
      .getByRole("button", { name: /^Brócolos/ })
      .first()
      .click();
    await expect(page.getByText("1 de 6")).toBeVisible();
    await page.getByRole("button", { name: "Gerar receita" }).click();
    await expect(page).toHaveURL(/\/receitas\/[0-9a-zA-Z]{10}$/, { timeout: 20_000 });
    await expect(page.getByRole("link", { name: "Brócolos" }).first()).toBeVisible();
  });
});

test.describe("dia completo e proteína à escolha (conta própria)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('o dia todo: uma receita por refeição e depois para o "Hoje"', async ({
    context,
    page,
    baseURL,
  }, testInfo) => {
    await signIn(context, baseURL!, `dia-${testInfo.project.name}@protein-plate.local`, {
      fresh: true,
    });
    await completeOnboarding(page);

    await page.goto("/receitas");
    await page.getByRole("link", { name: /O dia todo/ }).click();
    await expect(page.getByRole("heading", { name: "O dia todo em receitas" })).toBeVisible();
    await page.getByRole("button", { name: "Gerar o meu dia" }).click();
    // The model runs after the response: the page follows the job until every meal settles
    await expect(page).toHaveURL(/\/receitas\/dia\/ver\?job=[0-9a-f]{24}$/, { timeout: 30_000 });
    await expect(page.getByRole("heading", { name: "O teu dia em receitas" })).toBeVisible();
    const apply = page.getByRole("button", { name: "Pôr o dia todo no meu dia" });
    await expect(apply).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/^A preparar a receita/)).toHaveCount(0);
    const cards = page.getByRole("link", { name: /Ver receita/ });
    expect(await cards.count()).toBeGreaterThanOrEqual(2);
    // The link survives a reload (the state is in the job, not in the browser)
    await page.reload();
    await expect(cards).toHaveCount(await cards.count());

    await apply.click();
    await expect(page.getByText("Feito: o teu dia já tem estas receitas.")).toBeVisible();
    await page.goto("/o-meu-dia");
    // Meals made from a recipe show it in their line of the agenda
    expect(
      await page
        .getByRole("list", { name: "Refeições do dia" })
        .getByText(/^Receita: /)
        .count(),
    ).toBeGreaterThanOrEqual(2);
  });

  test("proteína à escolha e sem cozinhar", async ({ context, page, baseURL }, testInfo) => {
    await signIn(context, baseURL!, `proteina-${testInfo.project.name}@protein-plate.local`, {
      fresh: true,
    });
    await completeOnboarding(page);

    await page.goto("/receitas/nova");
    await page.getByRole("button", { name: /^Mais opções/ }).click();
    await page.getByRole("radio", { name: /^Escolho eu/ }).click();
    const grams = page.getByLabel("Gramas de proteína por dose");
    await grams.fill("35");
    await grams.blur();
    await page.getByRole("checkbox", { name: /Sem cozinhar/ }).click();
    await page.getByRole("button", { name: "Gerar receita" }).click();
    await expect(page).toHaveURL(/\/receitas\/[0-9a-zA-Z]{10}$/, { timeout: 20_000 });
    await expect(page.getByText("Pediste 35 g por dose.")).toBeVisible();
    await expect(page.getByText("Sem cozinhar", { exact: true })).toBeVisible();
  });
});

test("sem sessão, gerar receitas pede para entrar", async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.goto("/receitas/nova");
  await expect(page).toHaveURL(/\/entrar\?next=%2Freceitas%2Fnova$/);
  const data = {
    foodIds: ["ovo", "tomate"],
    meal: "almoco",
    maxMinutes: 20,
    servings: 1,
    locale: "pt",
  };
  // The versioned path and the one from before /api/v1 are the same handler
  for (const path of ["/api/v1/recipes", "/api/recipes"]) {
    const response = await page.request.post(path, { data });
    expect([path, response.status()]).toEqual([path, 401]);
  }
  for (const path of ["/api/v1/recipes/day/0123456789abcdef01234567", "/api/recipes/day/x"]) {
    const response = await page.request.get(path);
    expect([path, response.status()]).toEqual([path, 401]);
  }
  await context.close();
});
