import type { Context, MiddlewareHandler } from "hono";
import {
  AUD_TAG,
  TEAM_DOMAIN,
  accessKeySource,
  issuerFor,
  verifyAccessJwt,
  type KeySource,
} from "./access";
import { messagePage } from "../ui/layout";
import type { AdminEnv } from "../types";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function deny(c: Context<AdminEnv>) {
  return c.html(messagePage("Sem acesso", "Esta página não está disponível."), 403);
}

/** The allowed emails, lowercase (blanks and whitespace don't count). */
export function allowedEmails(list: string | undefined): Set<string> {
  return new Set(
    (list ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

/**
 * Every request goes through here (including the CSS, the icon and the error pages). Fails closed:
 * without a complete configuration, without a token, with an invalid token or with an email not on
 * the list, it refuses. The reason never goes into the response or the logs. `getKeys` exists only
 * so tests can supply their own keys; in the Worker they come from the Access team.
 */
export function requireAccess(getKeys?: KeySource): MiddlewareHandler<AdminEnv> {
  return async (c, next) => {
    const env = c.env;

    // Local development: only with the local config variable and only for requests to localhost
    if (env.ADMIN_DEV_BYPASS === "1") {
      if (!LOCAL_HOSTS.has(new URL(c.req.url).hostname)) return deny(c);
      c.set("adminEmail", "local");
      return next();
    }

    const team = env.ACCESS_TEAM_DOMAIN ?? "";
    const audience = env.ACCESS_AUD ?? "";
    const allowed = allowedEmails(env.ADMIN_EMAILS);
    if (!TEAM_DOMAIN.test(team) || !AUD_TAG.test(audience) || allowed.size === 0) {
      return c.html(
        messagePage(
          "Backoffice por configurar",
          "Falta a configuração do Cloudflare Access neste ambiente.",
        ),
        503,
      );
    }

    const token = c.req.header("Cf-Access-Jwt-Assertion");
    if (!token) return deny(c);
    try {
      const { email } = await verifyAccessJwt(token, {
        issuer: issuerFor(team),
        audience,
        getKeys: getKeys ?? accessKeySource(team),
      });
      if (!allowed.has(email)) return deny(c);
      c.set("adminEmail", email);
    } catch {
      return deny(c);
    }
    return next();
  };
}
