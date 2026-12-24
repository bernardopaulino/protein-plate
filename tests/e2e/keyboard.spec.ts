import { expect, test } from "@playwright/test";
import { ONBOARDED_STATE, completeOnboarding, signIn } from "./support/auth";
import { mealRow } from "./support/day";

/** Single choices move with the arrows and take one Tab stop, as their role promises. */
test("catálogo: as setas mudam de secção", async ({ page }) => {
  await page.goto("/alimentos");
  const all = page.getByRole("radio", { name: /^Todos/ });
  const protein = page.getByRole("radio", { name: /^Proteína/ });
  await all.click();
  await expect(all).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(protein).toBeFocused();
  await expect(protein).toBeChecked();
  await expect(all).not.toBeChecked();
  // One Tab stop for the whole group: the next one is already the first food
  await page.keyboard.press("Tab");
  await expect(page.getByRole("region").first().getByRole("link").first()).toBeFocused();
});

test.describe("com sessão", () => {
  test.use({ storageState: ONBOARDED_STATE });

  test("receitas: as setas mudam de separador", async ({ page }) => {
    await page.goto("/receitas");
    const saved = page.getByRole("tab", { name: /^Guardadas/ });
    const recent = page.getByRole("tab", { name: /^Recentes/ });
    await saved.click();
    await page.keyboard.press("ArrowRight");
    await expect(recent).toBeFocused();
    await expect(recent).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowLeft");
    await expect(saved).toHaveAttribute("aria-selected", "true");
  });

  test("preferências: opções únicas com setas, múltiplas com espaço", async ({ page }) => {
    await page.goto("/conta/preferencias");
    await page.getByRole("button", { name: "Continuar" }).click();
    const snack = page.getByRole("checkbox", { name: /^Ceia/ });
    await expect(snack).not.toBeChecked();
    await snack.focus();
    await page.keyboard.press("Space");
    await expect(snack).toBeChecked();
    const yes = page.getByRole("radio", { name: "Sim", exact: true });
    const no = page.getByRole("radio", { name: "Não", exact: true });
    await yes.click();
    await page.keyboard.press("ArrowRight");
    await expect(no).toBeChecked();
  });

  test("hoje: a refeição abre e fecha com o teclado e o foco volta ao fechar os alimentos", async ({
    page,
  }) => {
    await page.goto("/o-meu-dia");
    const row = mealRow(page, "Almoço");
    const meal = page.getByRole("region", { name: "Almoço", exact: true });
    await row.focus();
    await page.keyboard.press("Enter");
    await expect(row).toHaveAttribute("aria-expanded", "true");
    await expect(meal).toBeVisible();

    const add = meal.getByRole("button", { name: "Adicionar alimento" });
    await add.click();
    const foods = page.getByRole("dialog", { name: /^Adicionar a/ });
    await foods.getByLabel("Procurar").fill("skyr");
    await expect(foods.getByText("1 alimento", { exact: true })).toBeVisible();
    // One tap adds it, and the sheet stays open for the next one
    await foods.getByRole("button", { name: /^Adicionar: / }).click();
    await expect(foods.getByText(/ adicionado\.$/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(foods).toBeHidden();
    await expect(add).toBeFocused();
    await expect(meal.getByRole("link", { name: /skyr/i })).toBeVisible();

    await row.focus();
    await page.keyboard.press("Enter");
    await expect(row).toHaveAttribute("aria-expanded", "false");
    await expect(meal).toBeHidden();
  });
});

test("apagar a conta: pede confirmação, dá para cancelar e só depois apaga", async ({
  context,
  page,
  baseURL,
}, testInfo) => {
  await signIn(context, baseURL!, `apagar-${testInfo.project.name}@protein-plate.local`, {
    fresh: true,
  });
  await completeOnboarding(page);
  await page.goto("/conta");
  const open = page.getByRole("button", { name: "Apagar conta" });
  const dialog = page.getByRole("alertdialog", { name: "Apagar conta" });
  await open.click();
  await expect(dialog.getByRole("button", { name: "Cancelar" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();

  // The answer is simulated: locally, Better Auth may be set to another port and refuse the origin
  let requests = 0;
  await page.route("**/api/auth/delete-user", async (route) => {
    requests += 1;
    await route.fulfill({ json: { success: true, message: "User deleted" } });
  });
  await open.click();
  expect(requests).toBe(0);
  await dialog.getByRole("button", { name: "Apagar a minha conta para sempre" }).click();
  await expect(page).toHaveURL(/:\d+\/$/);
  expect(requests).toBe(1);
});
