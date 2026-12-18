"use server";

import { cookies, headers } from "next/headers";
import { isDemoUser } from "@/domain/demo";
import { getAuth, getSession } from "../auth/session";
import { getDb } from "../db/client";
import { getBindings, getEnv } from "../env";
import { createDemoSession } from "../services/demo";
import { quotaKey } from "../services/quota";
import { countedAction, type Result } from "./shared";

// "Ver a app sem conta": signs into the shared demo account and out of it. No input from the
// client at all: the account is fixed and the session is created here.

const encoder = new TextEncoder();

/** Signs a cookie value the way Better Auth does: `<value>.<base64 HMAC-SHA256>`. */
async function signCookieValue(value: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return `${value}.${btoa(String.fromCharCode(...new Uint8Array(signature)))}`;
}

export const startDemoAction = countedAction(async (): Promise<Result<null>> => {
  const env = getEnv();
  if (env.DEMO !== "on") return { ok: false, code: "not_allowed" };
  // Someone with a real session keeps it: the demo is for visitors
  if (await getSession()) return { ok: false, code: "not_allowed" };

  // Each click creates a session row: the same limiter as the recipes, by a daily hash of the IP
  const ip = (await headers()).get("cf-connecting-ip") ?? "local";
  const key = await quotaKey(env.IP_HASH_SECRET, `demo:${ip}`);
  if (!(await getBindings().RECIPE_LIMITER.limit({ key })).success) {
    return { ok: false, code: "rate_limited" };
  }

  const { token, expiresAt } = await createDemoSession(getDb());
  const { sessionToken } = (await (await getAuth()).$context).authCookies;
  // The name and the attributes Better Auth uses (the __Secure- prefix over HTTPS included)
  (await cookies()).set(sessionToken.name, await signCookieValue(token, env.BETTER_AUTH_SECRET), {
    httpOnly: true,
    sameSite: "lax",
    secure: sessionToken.attributes.secure ?? false,
    path: sessionToken.attributes.path ?? "/",
    expires: expiresAt,
  });
  return { ok: true, data: null };
});

/** Leaves the demo (to create a real account): ends this session only. */
export const endDemoAction = countedAction(async (): Promise<Result<null>> => {
  const session = await getSession();
  if (!session || !isDemoUser(session.user.id)) return { ok: false, code: "not_allowed" };
  // nextCookies() (auth.ts) turns Better Auth's Set-Cookie into Next cookies
  await (await getAuth()).api.signOut({ headers: await headers() });
  return { ok: true, data: null };
});
