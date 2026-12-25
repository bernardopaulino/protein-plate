import { expect, test, type Page } from "@playwright/test";
import { completeOnboarding, signIn } from "./support/auth";

const line = (page: Page, name: string) =>
  page.getByRole("main").getByRole("button", { name: new RegExp(`^${name}`) });

/** Opens one line of the list and returns its sheet. */
async function openLine(page: Page, name: string) {
  await line(page, name).click();
  const sheet = page.getByRole("dialog", { name, exact: true });
  await expect(sheet).toBeVisible();
  return sheet;
}

/** An account of its own: these tests change what the other ones count on. */
test("as minhas preferências: cada linha mostra o que está guardado e grava só a sua parte", async ({
  context,
  page,
  baseURL,
}, testInfo) => {
  await signIn(context, baseURL!, `preferencias-${testInfo.project.name}@protein-plate.local`, {
    fresh: true,
  });
  await completeOnboarding(page);
  await page.goto("/conta");
  await page.getByRole("link", { name: "As minhas preferências" }).click();
  await expect(page).toHaveURL(/\/conta\/preferencias$/);

  // Filled in without consent: only the goal (160 g) was saved, never the weight
  await expect(line(page, "Meta diária")).toContainText("160 g de proteína");
  await expect(line(page, "Alimentação e alergias")).toContainText("Como de tudo · sem alergias");
  await expect(line(page, "Alimentos de que gosto")).toContainText("Como de tudo");
  await expect(line(page, "Cozinha")).toContainText("Até 20 min · fogão, micro-ondas");

  let sheet = await openLine(page, "Meta diária");
  await expect(sheet.getByLabel("Meta diária")).toHaveValue("160");
  await sheet.getByLabel("Meta diária").fill("150");
  await sheet.getByRole("button", { name: "Guardar" }).click();
  await expect(sheet).toBeHidden();
  await expect(line(page, "Meta diária")).toContainText("150 g de proteína");
  await expect(line(page, "Meta diária")).toContainText("Guardado");

  // An allergy is only saved with consent, asked for right there
  sheet = await openLine(page, "Alimentação e alergias");
  await sheet.getByRole("radio", { name: /^Vegetariana/ }).click();
  await sheet.getByRole("checkbox", { name: "Amendoim" }).click();
  await expect(sheet.getByRole("button", { name: "Guardar" })).toBeDisabled();
  await sheet.getByRole("checkbox", { name: /^Guardar as minhas alergias/ }).check();
  await sheet.getByRole("button", { name: "Guardar" }).click();
  await expect(sheet).toBeHidden();

  // It is in the account, the rest stayed, and whoever eats everything still does
  await page.reload();
  await expect(line(page, "Meta diária")).toContainText("150 g de proteína");
  await expect(line(page, "Alimentação e alergias")).toContainText(
    "Vegetariana · alergias: amendoim",
  );
  await expect(line(page, "Alimentos de que gosto")).toContainText("Como de tudo");
  await expect(line(page, "Cozinha")).toContainText("Até 20 min · fogão, micro-ondas");
});

test("as minhas preferências: com poucas fontes de proteína, diz quais vai juntar", async ({
  context,
  page,
  baseURL,
}, testInfo) => {
  await signIn(context, baseURL!, `poucas-${testInfo.project.name}@protein-plate.local`, {
    fresh: true,
  });
  await completeOnboarding(page);
  await page.goto("/conta/preferencias");

  let sheet = await openLine(page, "Alimentos de que gosto");
  await sheet.getByRole("checkbox", { name: /^Como de tudo/ }).click();
  await expect(sheet.getByRole("button", { name: "Guardar" })).toBeDisabled();
  await sheet.getByRole("button", { name: /^Escolher todos: Aves/ }).click();
  await sheet.getByRole("button", { name: "Guardar" }).click();
  await expect(sheet).toBeHidden();
  await expect(line(page, "Alimentos de que gosto")).toContainText(/\d alimentos/);

  sheet = await openLine(page, "Alimentação e alergias");
  await expect(sheet.getByText(/^Ficas com poucas fontes de proteína/)).toHaveCount(0);
  await sheet.getByRole("radio", { name: /^Vegana/ }).click();
  await expect(sheet.getByText(/^Ficas com poucas fontes de proteína/)).toBeVisible();
  await sheet.getByRole("button", { name: "Guardar" }).click();
  await expect(sheet).toBeHidden();
  await expect(line(page, "Alimentos de que gosto")).toContainText("3 alimentos");
});
