import { expect, test } from "@playwright/test";
import { completeOnboarding, signIn } from "./support/auth";

test('"comi isto hoje": marca o dia, fica depois de recarregar e tira-se a marca', async ({
  context,
  page,
  baseURL,
}, testInfo) => {
  await signIn(context, baseURL!, `semana-${testInfo.project.name}@protein-plate.local`, {
    fresh: true,
  });
  await completeOnboarding(page);
  await page.goto("/o-meu-dia");

  const week = page.getByRole("list", { name: "Últimos 7 dias" });
  await expect(week.getByRole("listitem")).toHaveCount(7);
  // Nothing marked yet: every day is just empty
  await expect(week.getByText(/sem marca$/)).toHaveCount(7);

  await page.getByRole("button", { name: "Comi isto hoje" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Marcado: \d+ g/ })).toHaveCount(1);
  await expect(week.getByText(/sem marca$/)).toHaveCount(6);

  await page.reload();
  await expect(page.getByText(/^Hoje: \d+ g de proteína\.$/)).toBeVisible();
  await page.getByRole("button", { name: "Tirar a marca" }).click();
  await expect(page.getByRole("button", { name: "Comi isto hoje" })).toBeVisible();
  await expect(week.getByText(/sem marca$/)).toHaveCount(7);
});
