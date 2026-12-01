"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { preferencesInputSchema } from "@/domain/contracts/profile";
import { CATALOG, FOOD_INDEX } from "@/content/catalog";
import { CONSENT_COOKIE, CONSENT_COOKIE_MAX_AGE } from "../auth/config";
import { getSession } from "../auth/session";
import { getDb } from "../db/client";
import { getEnv } from "../env";
import { exportUserData } from "../services/data-export";
import { savePreferences } from "../services/preferences";
import { loadProfile, recordConsent, setShowKcal } from "../services/profile";
import { countedAction, invalid, unauthorized, type Result } from "./shared";

// Server Actions: o user ID vem sempre da sessão; tudo o que chega do cliente passa por Zod.
// Todas passam por `countedAction` (contadores do funcionamento: recusas e exceções).

// A conta: termos e consentimento, preferências, exportação. O dia está em day.ts e as receitas em
// recipes.ts.

/** "Entrar": ao continuar, a pessoa aceita os termos (cookie curto lido pelo Better Auth). */
export const acceptTermsAction = countedAction(async (input: unknown): Promise<Result<null>> => {
  const parsed = z
    .object({ accepted: z.literal(true) })
    .strict()
    .safeParse(input);
  if (!parsed.success) return invalid;
  const env = getEnv();
  (await cookies()).set(CONSENT_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    secure: env.BETTER_AUTH_URL.startsWith("https://"),
    path: "/",
    maxAge: CONSENT_COOKIE_MAX_AGE,
  });
  return { ok: true, data: null };
});

/**
 * /conta/bem-vindo, depois do login: regista o consentimento (contas novas) e diz se a pessoa já
 * concluiu o formulário de boas-vindas.
 */
export const welcomeAction = countedAction(async (): Promise<Result<{ onboarded: boolean }>> => {
  const session = await getSession();
  if (!session) return unauthorized;
  const db = getDb();
  const jar = await cookies();
  if (jar.get(CONSENT_COOKIE)) {
    await recordConsent(db, session.user.id);
    jar.delete(CONSENT_COOKIE);
  }
  const profile = await loadProfile(db, session.user.id);
  return { ok: true, data: { onboarded: Boolean(profile?.onboardedAt) } };
});

/** Formulário de boas-vindas e "As minhas preferências". */
export const savePreferencesAction = countedAction(
  async (input: unknown): Promise<Result<null>> => {
    const session = await getSession();
    if (!session) return unauthorized;
    const parsed = preferencesInputSchema.safeParse(input);
    if (!parsed.success) return invalid;
    const result = await savePreferences(
      getDb(),
      session.user.id,
      parsed.data,
      CATALOG,
      FOOD_INDEX,
    );
    return result.ok ? { ok: true, data: null } : { ok: false, code: result.code };
  },
);

/** "Mostrar calorias" no "Hoje" (só informação; nunca uma meta). */
export const setShowKcalAction = countedAction(async (input: unknown): Promise<Result<null>> => {
  const session = await getSession();
  if (!session) return unauthorized;
  const parsed = z.object({ show: z.boolean() }).strict().safeParse(input);
  if (!parsed.success) return invalid;
  const saved = await setShowKcal(getDb(), session.user.id, parsed.data.show);
  return saved ? { ok: true, data: null } : { ok: false, code: "no_profile" };
});

export const exportDataAction = countedAction(
  async (): Promise<Result<Awaited<ReturnType<typeof exportUserData>>>> => {
    const session = await getSession();
    if (!session) return unauthorized;
    return { ok: true, data: await exportUserData(getDb(), session.user.id) };
  },
);
