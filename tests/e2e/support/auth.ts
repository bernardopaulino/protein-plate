import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { expect, type BrowserContext, type Page } from "@playwright/test";

const ROOT = join(import.meta.dirname, "..", "..", "..");

/** Session saved by the setup (user with the form completed). */
export const ONBOARDED_STATE = join(ROOT, "tests", "e2e", ".auth", "onboarded.json");

/**
 * Signs in without going through Google: creates the user and a session in the local D1
 * (scripts/dev/session.ts) and sets the signed cookie in the browser. `fresh` deletes the
 * profile, so the form shows up again.
 */
export async function signIn(
  context: BrowserContext,
  baseURL: string,
  email: string,
  { fresh = false } = {},
) {
  const out = execFileSync(
    "npx",
    ["tsx", "--env-file=.dev.vars", "scripts/dev/session.ts", email, ...(fresh ? ["--fresh"] : [])],
    { cwd: ROOT, encoding: "utf8", shell: process.platform === "win32" },
  );
  const { name, value } = JSON.parse(out.trim().split("\n").at(-1)!) as {
    name: string;
    value: string;
  };
  await context.addCookies([{ name, value, url: baseURL, httpOnly: true, sameSite: "Lax" }]);
}

/** Fills in the welcome form with the minimum (80 kg, 4 meals, poultry and eggs). */
export async function completeOnboarding(page: Page) {
  await page.goto("/comecar");
  await page.getByLabel("Peso").fill("80");
  // The live result proves the page is already hydrated
  await expect(page.getByText("160", { exact: true })).toBeVisible();
  const next = page.getByRole("button", { name: "Continuar" });
  await next.click();
  await expect(page.getByRole("heading", { name: "Como é o teu dia?" })).toBeVisible();
  await next.click();
  await expect(page.getByRole("heading", { name: "Há alguma coisa que não comes?" })).toBeVisible();
  await next.click();
  await expect(page.getByRole("heading", { name: "Do que gostas?" })).toBeVisible();
  await expect(page.getByText(/Escolhe pelo menos 3 fontes de proteína/)).toBeVisible();
  await page.getByRole("button", { name: "Escolher todos: Aves" }).click();
  await page.getByRole("button", { name: "Escolher todos: Ovos" }).click();
  await expect(page.getByText(/Escolhe pelo menos 3 fontes de proteína/)).toBeHidden();
  await next.click();
  await expect(page.getByRole("heading", { name: "E na cozinha?" })).toBeVisible();
  await next.click();
  await expect(page.getByRole("heading", { name: "O teu plano está pronto" })).toBeVisible();
  await page.getByLabel(/Autorizo o Protein Plate/).check();
  await page.getByRole("button", { name: "Criar o meu plano" }).click();
  await expect(page).toHaveURL(/\/o-meu-dia$/, { timeout: 20_000 });
  await expect(
    page
      .getByText(/Meta atingida/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
}
