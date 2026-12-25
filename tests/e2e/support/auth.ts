import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { expect, type BrowserContext, type Page } from "@playwright/test";

const ROOT = join(import.meta.dirname, "..", "..", "..");

/** The sentence of "Refeições" when the meals add up to the goal. */
export const REACHES = /^As \d refeições juntas chegam aos teus \d+\sg de proteína\.$/;

/** Session saved by the setup (user with the form completed). */
export const ONBOARDED_STATE = join(ROOT, "tests", "e2e", ".auth", "onboarded.json");

/**
 * Signs in without going through Google: creates the user and a session in the local D1
 * (scripts/dev/session.ts) and sets the signed cookie in the browser. `fresh` starts the account
 * over (profile, day, favorites, history), so the form shows up again.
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

/**
 * Fills in the welcome form: three steps (80 kg, the default four meals, no restrictions). Liked
 * foods start as "Como de tudo"; no consent, so only the goal is saved (the weight stays in the
 * browser).
 */
export async function completeOnboarding(page: Page) {
  await page.goto("/comecar");
  await page.getByLabel("Peso").fill("80");
  // The live result proves the page is already hydrated
  await expect(page.getByText("160", { exact: true })).toBeVisible();
  await expect(page.getByText("Passo 1 de 3")).toBeVisible();
  const next = page.getByRole("button", { name: "Continuar" });
  await next.click();
  await expect(page.getByRole("heading", { name: "Como é o teu dia?" })).toBeVisible();
  await next.click();
  await expect(page.getByRole("heading", { name: "Há alguma coisa que não comes?" })).toBeVisible();
  await page.getByRole("button", { name: "Criar o meu plano" }).click();
  await expect(page).toHaveURL(/\/refeicoes$/, { timeout: 20_000 });
  await expect(page.getByText(REACHES)).toBeVisible();
}
