import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { symmetricDecrypt } from "better-auth/crypto";
import { nextCookies } from "better-auth/next-js";
import { and, eq } from "drizzle-orm";
import { isDemoUser } from "@/domain/demo";
import type { AppEnv } from "@/lib/env";
import type { Db } from "../db/client-core";
import * as authSchema from "../db/auth-schema";
import { log } from "../log";
import { appleClientSecret, revokeAppleToken, type AppleCredentials } from "./apple";
import { hashedRateLimitStorage } from "./rate-limit-storage";
import { CONSENT_COOKIE, FRESH_SESSION_SECONDS, SESSION_EXPIRES_IN } from "./config";

const NAME_MAX_CHARS = 80;

/** From the Google or Apple profile we keep only the name (no photo). */
function socialProfileToUser(profile: { name?: unknown }) {
  const name = typeof profile.name === "string" ? profile.name.trim().slice(0, NAME_MAX_CHARS) : "";
  return { name, image: undefined };
}

export function appleCredentials(env: AppEnv): AppleCredentials | null {
  const { APPLE_CLIENT_ID, APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY } = env;
  if (!APPLE_CLIENT_ID || !APPLE_TEAM_ID || !APPLE_KEY_ID || !APPLE_PRIVATE_KEY) return null;
  return {
    clientId: APPLE_CLIENT_ID,
    teamId: APPLE_TEAM_ID,
    keyId: APPLE_KEY_ID,
    privateKey: APPLE_PRIVATE_KEY,
  };
}

export function readCookie(header: string | null | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

/**
 * Better Auth per request (the Drizzle client belongs to the request). Google and Apple sign-in
 * only, via redirect. Rules: new accounts only from "Criar conta" with the terms accepted; no
 * implicit linking between accounts with the same email; deleting the account requires a fresh
 * sign-in; Apple tokens are revoked; sessions store no IP or user agent.
 */
export async function createAuth(
  env: AppEnv,
  db: Db,
  options: { waitUntil?: (p: Promise<unknown>) => void } = {},
) {
  const apple = appleCredentials(env);
  const google =
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET }
      : null;

  return betterAuth({
    appName: "Protein Plate",
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.BETTER_AUTH_URL, "https://appleid.apple.com"],
    // D1 does not support interactive transactions
    database: drizzleAdapter(db, { provider: "sqlite", schema: authSchema, transaction: false }),
    emailAndPassword: { enabled: false },
    session: {
      expiresIn: SESSION_EXPIRES_IN,
      updateAge: 24 * 60 * 60,
      // Deleting the account (no password) requires a session created less than 5 minutes ago
      freshAge: FRESH_SESSION_SECONDS,
      // The session in a cookie for 5 minutes: most requests skip the D1 read. Encrypted (JWE), so
      // the name and email in it can't be read from the cookie. The cost: a session deleted
      // elsewhere (another device) stays valid here for up to 5 minutes
      cookieCache: { enabled: true, maxAge: 5 * 60, strategy: "jwe" },
    },
    socialProviders: {
      ...(google
        ? {
            google: {
              ...google,
              disableImplicitSignUp: true,
              prompt: "select_account" as const,
              mapProfileToUser: socialProfileToUser,
            },
          }
        : {}),
      ...(apple
        ? {
            apple: {
              clientId: apple.clientId,
              clientSecret: await appleClientSecret(apple),
              disableImplicitSignUp: true,
              mapProfileToUser: socialProfileToUser,
            },
          }
        : {}),
    },
    account: {
      // Signing in with another account's email does not get into that account
      accountLinking: { enabled: false, disableImplicitLinking: true },
      // The Apple refresh token (to revoke it when the account is deleted) is stored encrypted
      encryptOAuthTokens: true,
    },
    user: {
      deleteUser: {
        enabled: true,
        // Apple requires revoking the tokens; everything else is deleted by cascade (profile,
        // days, items, saved recipes, sessions and accounts)
        beforeDelete: async (user) => {
          // The shared demo account is never deleted (the cron resets it instead)
          if (isDemoUser(user.id)) {
            throw new APIError("FORBIDDEN", { message: "Demo account", code: "DEMO_ACCOUNT" });
          }
          if (!apple) return;
          const rows = await db
            .select({ refreshToken: authSchema.account.refreshToken })
            .from(authSchema.account)
            .where(
              and(
                eq(authSchema.account.userId, user.id),
                eq(authSchema.account.providerId, "apple"),
              ),
            );
          for (const row of rows) {
            if (!row.refreshToken) continue;
            const refreshToken = await symmetricDecrypt({
              key: env.BETTER_AUTH_SECRET,
              data: row.refreshToken,
            }).catch(() => null);
            if (refreshToken) {
              const ok = await revokeAppleToken(apple, refreshToken).catch(() => false);
              if (!ok) log({ level: "warn", msg: "apple_revoke_failed" });
            }
          }
        },
      },
    },
    databaseHooks: {
      account: {
        // Minimization: only the Apple refresh token is kept (encrypted), used for revocation
        create: {
          before: async (account) => ({
            data: {
              ...account,
              idToken: null,
              accessToken: null,
              accessTokenExpiresAt: null,
              refreshToken: account.providerId === "apple" ? account.refreshToken : null,
            },
          }),
        },
        update: {
          before: async (account) => ({
            data: {
              ...account,
              idToken: null,
              accessToken: null,
              accessTokenExpiresAt: null,
              ...(account.providerId && account.providerId !== "apple"
                ? { refreshToken: null }
                : {}),
            },
          }),
        },
      },
      session: {
        // Minimization: the session stores no IP or user agent
        create: {
          before: async (session) => ({ data: { ...session, ipAddress: null, userAgent: null } }),
        },
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        // New account only after accepting the terms on the "Criar conta" screen (10-minute cookie)
        if (ctx.path === "/sign-in/social" && ctx.body?.requestSignUp === true) {
          const consent = readCookie(ctx.headers?.get("cookie"), CONSENT_COOKIE);
          if (!consent) {
            throw new APIError("FORBIDDEN", {
              message: "Consent required",
              code: "CONSENT_REQUIRED",
            });
          }
        }
        // No ID tokens from the browser: sign-in is always via redirect
        if (ctx.path === "/sign-in/social" && ctx.body?.idToken !== undefined) {
          throw new APIError("BAD_REQUEST", {
            message: "Redirect sign-in only",
            code: "INVALID_REQUEST",
          });
        }
      }),
    },
    rateLimit: {
      enabled: true,
      // Not storage: "database": that one keeps the IP in plaintext in the key
      customStorage: hashedRateLimitStorage(db, env.IP_HASH_SECRET),
      customRules: {
        "/delete-user": { window: 60, max: 5 },
        "/sign-in/social": { window: 60, max: 10 },
      },
    },
    advanced: {
      cookiePrefix: "pp",
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        secure: env.BETTER_AUTH_URL.startsWith("https://"),
      },
      ...(options.waitUntil ? { backgroundTasks: { handler: options.waitUntil } } : {}),
    },
    onAPIError: { errorURL: "/entrar" },
    logger: {
      // Explicit: Better Auth "info" logs may contain emails
      level: "warn",
      // Only the message, short and on one line: Drizzle errors carry the query parameters
      log: (level, message) => {
        const detail = (String(message).split("\nparams:")[0] ?? "")
          .replace(/\p{Cc}+/gu, " ")
          .slice(0, 300);
        log({ level: level === "error" ? "error" : "warn", msg: "better_auth", detail });
      },
    },
    plugins: [nextCookies()],
  });
}
