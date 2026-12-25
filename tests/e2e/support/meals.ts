import { expect, type Locator, type Page } from "@playwright/test";

/** A meal's line in "Refeições" (its name starts the button's name). */
export function mealRow(page: Page, meal: string): Locator {
  const name = new RegExp(`^${meal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} `);
  return page.getByRole("list", { name: "As tuas refeições" }).getByRole("button", { name });
}

/** Opens a meal of "Refeições" in place (if it isn't open yet) and returns its content. */
export async function openMeal(page: Page, meal: string): Promise<Locator> {
  const row = mealRow(page, meal);
  if ((await row.getAttribute("aria-expanded")) !== "true") await row.click();
  const open = page.getByRole("region", { name: meal, exact: true });
  await expect(open).toBeVisible();
  return open;
}

/**
 * Everything on screen is in the account. The page says so only when nothing is pending; the answer
 * to a request could be the one of an earlier change.
 */
export const expectSaved = (page: Page) =>
  expect(page.getByText("Guardado na tua conta.")).toBeAttached();

/** Switches "Calorias" in the options and closes them. */
export async function toggleKcal(page: Page, on: boolean) {
  await page.getByRole("button", { name: "Opções", exact: true }).click();
  const options = page.getByRole("dialog", { name: "Opções", exact: true });
  const toggle = options.getByRole("switch", { name: "Calorias" });
  await expect(toggle).toHaveAttribute("aria-checked", String(!on));
  // The switch flips on screen right away; wait for the Server Action to save
  const saved = page.waitForResponse(
    (r) => r.request().method() === "POST" && new URL(r.url()).pathname === "/refeicoes",
  );
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", String(on));
  await saved;
  await options.getByRole("button", { name: "Fechar" }).click();
  await expect(options).toBeHidden();
}
