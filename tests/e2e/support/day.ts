import { expect, type Locator, type Page } from "@playwright/test";

/** A meal's line in the agenda of "O meu dia" (its name starts the button's name). */
export function mealRow(page: Page, meal: string): Locator {
  const name = new RegExp(`^${meal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} `);
  return page.getByRole("list", { name: "Refeições do dia" }).getByRole("button", { name });
}

/**
 * Opens a meal of "O meu dia" and returns it: the panel beside the agenda on wide screens, the
 * bottom sheet on narrow ones (only the visible one is found).
 */
export async function openMeal(page: Page, meal: string): Promise<Locator> {
  await mealRow(page, meal).click();
  const open = page.getByRole("region", { name: meal, exact: true });
  await expect(open).toBeVisible();
  return open;
}

/** Closes the bottom sheet, if there is one (on wide screens the panel stays). */
export async function closeMeal(page: Page) {
  const sheet = page.getByRole("dialog");
  if (await sheet.isVisible()) {
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
  }
}
