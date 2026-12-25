import { expect, test } from "@playwright/test";
import { completeOnboarding, signIn } from "./support/auth";

const NAV = { name: "Navegação principal" };

test("um visitante tem Entrar em vez das ligações da app", async ({ page }) => {
  for (const path of ["/", "/alimentos", "/alimentos/ovo", "/privacidade"]) {
    await page.goto(path);
    await expect(page.getByRole("banner").getByRole("link", { name: "Entrar" })).toBeVisible();
    await expect(page.getByRole("navigation", NAV)).toHaveCount(0);
  }
  await page.getByRole("banner").getByRole("link", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await expect(page.getByRole("heading", { name: "Entra para começar" })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "Entrar" })).toHaveCount(0);
});

test("quem entrou vai e volta entre Refeições e Perfil, também das páginas públicas, até sair", async ({
  context,
  page,
  baseURL,
}, testInfo) => {
  // Its own account: signing out ends the session
  await signIn(context, baseURL!, `sair-${testInfo.project.name}@protein-plate.local`, {
    fresh: true,
  });
  await completeOnboarding(page);

  const nav = page.getByRole("navigation", NAV).filter({ visible: true });
  const enter = page.getByRole("banner").getByRole("link", { name: "Entrar" });
  for (const path of ["/", "/alimentos"]) {
    await page.goto(path);
    await expect(nav.getByRole("link", { name: "Refeições" })).toBeVisible();
    await expect(enter).toHaveCount(0);
  }
  await nav.getByRole("link", { name: "Refeições" }).click();
  await expect(page).toHaveURL(/\/refeicoes$/);

  // On phones the profile is an icon on the green block; from md up it is in the header
  await page.getByRole("link", { name: "Perfil" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/conta$/);
  await page.getByRole("main").getByRole("link", { name: "Refeições" }).click();
  await expect(page).toHaveURL(/\/refeicoes$/);

  await page.goto("/conta");
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(enter).toBeVisible();
  await expect(nav).toHaveCount(0);
});

test("os endereços de antes do ecrã único levam às refeições", async ({ page }) => {
  for (const path of ["/o-meu-dia", "/receitas", "/receitas/nova", "/receitas/dia"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/entrar\?next=%2Frefeicoes$/);
  }
  await page.goto("/en/receitas/dia/ver?job=0123456789abcdef01234567");
  await expect(page).toHaveURL(/\/en\/entrar\?next=%2Frefeicoes$/);
});
