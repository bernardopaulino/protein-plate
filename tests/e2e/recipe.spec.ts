import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { completeOnboarding, signIn } from "./support/auth";
import { mealRow, openMeal } from "./support/meals";

/** An account of its own for each test: the limit is 5 recipes a minute per account. */
async function newPerson(page: Page, baseURL: string | undefined, email: string) {
  await signIn(page.context(), baseURL!, email, { fresh: true });
  await completeOnboarding(page);
}

const recipePage = /\/receitas\/[0-9a-zA-Z]{10}$/;
const recipeCards = (page: Page) =>
  page.getByRole("region", { name: "As tuas receitas" }).getByRole("link");

test("gerar a receita de uma refeição (modelo simulado), abri-la e voltar aos alimentos", async ({
  page,
  browser,
  baseURL,
}, testInfo) => {
  test.setTimeout(60_000);
  await newPerson(page, baseURL, `receita-${testInfo.project.name}@protein-plate.local`);
  await expect(recipeCards(page)).toHaveCount(0);

  const lunch = await openMeal(page, "Almoço");
  const foods = await lunch.getByRole("listitem").getByRole("link").allInnerTexts();
  expect(foods.length).toBeGreaterThanOrEqual(2);
  await lunch.getByRole("button", { name: "Gerar receita" }).click();

  // It takes the place of the foods, right there, and the focus goes to the way to open it
  const see = lunch.getByRole("link", { name: "Ver receita" });
  await expect(see).toBeVisible({ timeout: 20_000 });
  await expect(see).toBeFocused();
  await expect(recipeCards(page)).toHaveCount(1);
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);

  await see.click();
  await expect(page).toHaveURL(recipePage);
  const title = await page.getByRole("heading", { level: 1 }).innerText();
  const ingredients = page.getByRole("region", { name: "Ingredientes" });
  // Made with the foods of the meal
  for (const food of foods)
    await expect(ingredients.getByRole("link", { name: food })).toBeVisible();
  await expect(page.getByText(/Gerada por IA/)).toBeVisible();
  // It is already the lunch: nothing to use it for
  await expect(page.getByRole("button", { name: "Guardar receita" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Usar receita" })).toHaveCount(0);
  await page.getByRole("button", { name: "Guardar receita" }).click();
  await expect(page.getByRole("button", { name: "Guardar receita" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // Back: the meal has the recipe, and the list the mark of a saved one
  await page.goBack();
  await expect(mealRow(page, "Almoço")).toContainText(title);
  await expect(recipeCards(page).getByLabel("Guardada")).toBeVisible();

  // The foods are still there, as they were
  await openMeal(page, "Almoço");
  await lunch.getByRole("button", { name: "Voltar aos alimentos" }).click();
  await expect(mealRow(page, "Almoço")).toBeFocused();
  await expect(lunch.getByRole("listitem").getByRole("link")).toHaveText(foods);
  await page.reload();
  await openMeal(page, "Almoço");
  await expect(lunch.getByRole("listitem").getByRole("link")).toHaveText(foods);

  // And from the recipe's page it goes into another meal
  await recipeCards(page).click();
  await page.getByLabel("Em que refeição").selectOption({ label: "Jantar" });
  await page.getByRole("button", { name: "Usar receita" }).click();
  await expect(page.getByText("Feito: Jantar com esta receita.")).toBeVisible();
  const path = new URL(page.url()).pathname;
  await page.getByRole("link", { name: "Ver refeições" }).click();
  await expect(mealRow(page, "Jantar")).toContainText(title);

  // The recipe page opens without an account and has a long public cache
  const response = await page.request.get(path, { headers: { cookie: "" } });
  expect(response.headers()["cache-control"]).toContain("public");
  // A visitor is offered to sign in, and comes back to this recipe
  const visitor = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const shared = await visitor.newPage();
  await shared.goto(path);
  await shared.getByRole("link", { name: "Entrar para usar esta receita" }).click();
  await expect(shared).toHaveURL((url) => url.searchParams.get("next") === path);
  await visitor.close();
});

test("o dia todo: uma receita em cada refeição que ainda não tem", async ({
  page,
  baseURL,
}, testInfo) => {
  test.setTimeout(60_000);
  await newPerson(page, baseURL, `dia-${testInfo.project.name}@protein-plate.local`);
  await page.getByRole("button", { name: "Receitas para o dia todo" }).click();
  // The model runs after the response: each recipe shows as soon as it is ready
  await expect(page.getByRole("button", { name: "A gerar as receitas…" })).toHaveCount(0, {
    timeout: 30_000,
  });
  const dinner = await openMeal(page, "Jantar");
  await expect(dinner.getByRole("link", { name: "Ver receita" })).toBeVisible();
  const made = await recipeCards(page).count();
  expect(made).toBeGreaterThanOrEqual(2);
  // It is on the server, not only on the screen
  await page.reload();
  await expect(recipeCards(page)).toHaveCount(made);
  await openMeal(page, "Jantar");
  await expect(dinner.getByRole("link", { name: "Ver receita" })).toBeVisible();
});

test("ajustar: proteína à escolha e sem cozinhar, só nessa refeição", async ({
  page,
  baseURL,
}, testInfo) => {
  test.setTimeout(60_000);
  await newPerson(page, baseURL, `proteina-${testInfo.project.name}@protein-plate.local`);
  const breakfast = await openMeal(page, "Pequeno-almoço");
  await expect(breakfast.getByText("até 20 min · 1 dose")).toBeVisible();
  const adjust = breakfast.getByRole("button", { name: "Ajustar" });
  await adjust.click();
  const sheet = page.getByRole("dialog", { name: "Ajustar" });
  await sheet.getByRole("radio", { name: /^Escolho eu/ }).click();
  const grams = sheet.getByLabel("Gramas de proteína por dose");
  await grams.fill("35");
  await grams.blur();
  await sheet.getByRole("checkbox", { name: /Sem cozinhar/ }).click();
  await sheet.getByRole("button", { name: "Pronto" }).click();
  await expect(adjust).toBeFocused();
  await expect(breakfast.getByText("até 20 min · 1 dose · 35 g")).toBeVisible();
  await expect((await openMeal(page, "Lanche")).getByText("até 20 min · 1 dose")).toBeVisible();

  await breakfast.getByRole("button", { name: "Gerar receita" }).click();
  await breakfast.getByRole("link", { name: "Ver receita" }).click({ timeout: 20_000 });
  await expect(page).toHaveURL(recipePage);
  await expect(page.getByText("Pediste 35 g por dose.")).toBeVisible();
  await expect(page.getByText("Sem cozinhar", { exact: true })).toBeVisible();
});

test("sem sessão, a API das receitas recusa", async ({ page }) => {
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
});
