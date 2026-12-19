import { expect, test } from "@playwright/test";

test("ver a app sem conta: a demo abre o dia, não se apaga e leva a criar conta", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Ou vê a app sem conta" }).click();
  await expect(page).toHaveURL(/\/entrar$/);

  await page.getByRole("button", { name: "Ver a app sem conta" }).click();
  await expect(page).toHaveURL(/\/o-meu-dia$/, { timeout: 20_000 });
  await expect(page.getByText("Estás na demo.")).toBeVisible();
  await expect(
    page
      .getByText(/Meta atingida/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible();

  // A session cookie like any other: HTTP only, and it ends within two hours
  const [cookie] = (await context.cookies()).filter((c) => c.name.endsWith("session_token"));
  expect(cookie?.httpOnly).toBe(true);
  expect((cookie?.expires ?? 0) * 1000 - Date.now()).toBeLessThanOrEqual(2 * 60 * 60 * 1000);

  // The shared account can't be deleted
  await page.goto("/conta");
  await expect(page.getByText("Estás na demo.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Apagar conta" })).toHaveCount(0);

  // "Criar a minha conta" ends the demo session
  await page.getByRole("button", { name: "Criar a minha conta" }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await page.goto("/o-meu-dia");
  await expect(page).toHaveURL(/\/entrar\?next=%2Fo-meu-dia$/);
});
