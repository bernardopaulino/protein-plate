import { expect, test } from "@playwright/test";
import { completeOnboarding, signIn } from "./support/auth";

const TABS = { name: "Navegação principal" };

test("um visitante tem Entrar em vez dos separadores", async ({ page }) => {
  for (const path of ["/", "/alimentos", "/alimentos/ovo", "/privacidade"]) {
    await page.goto(path);
    await expect(page.getByRole("banner").getByRole("link", { name: "Entrar" })).toBeVisible();
    await expect(page.getByRole("navigation", TABS)).toHaveCount(0);
  }
  await page.getByRole("banner").getByRole("link", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await expect(page.getByRole("heading", { name: "Entra para começar" })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "Entrar" })).toHaveCount(0);
});

test("quem entrou tem os separadores também nas páginas públicas, até sair", async ({
  context,
  page,
  baseURL,
}, testInfo) => {
  // Its own account: signing out ends the session
  await signIn(context, baseURL!, `sair-${testInfo.project.name}@protein-plate.local`, {
    fresh: true,
  });
  await completeOnboarding(page);

  const tabs = page.getByRole("navigation", TABS).filter({ visible: true });
  const enter = page.getByRole("banner").getByRole("link", { name: "Entrar" });
  for (const path of ["/", "/alimentos"]) {
    await page.goto(path);
    await expect(tabs.getByRole("link", { name: "Hoje" })).toBeVisible();
    await expect(enter).toHaveCount(0);
  }

  await tabs.getByRole("link", { name: "Perfil" }).click();
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(enter).toBeVisible();
  await expect(tabs).toHaveCount(0);
});
