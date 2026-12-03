/**
 * Validation of the Cloudflare Access token (Cf-Access-Jwt-Assertion header), as the Access
 * documentation prescribes: RS256 signature with the team's public keys, `aud` with the application
 * tag, the team's `iss`, and expiry. WebCrypto only, no dependencies.
 */

/** A team public key, as served by /cdn-cgi/access/certs. */
export interface AccessKey {
  kid: string;
  kty: string;
  n: string;
  e: string;
}

/** Returns the team's keys; `refresh` forces a fresh read (unknown key: there was a rotation). */
export type KeySource = (options: { refresh: boolean }) => Promise<AccessKey[]>;

export class AccessDenied extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "AccessDenied";
  }
}

/** Leeway for clock skew (seconds). */
const LEEWAY_S = 60;

/** Valid team name (the cloudflareaccess.com subdomain). */
export const TEAM_DOMAIN = /^[a-z0-9-]{1,63}$/;
/** The application tag: 64 hex characters. */
export const AUD_TAG = /^[0-9a-f]{64}$/;

export function issuerFor(teamDomain: string): string {
  return `https://${teamDomain}.cloudflareaccess.com`;
}

function base64UrlToBytes(text: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) throw new AccessDenied("malformed");
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function decodeJson(part: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(new TextDecoder().decode(base64UrlToBytes(part)));
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
  } catch {
    // falls through to the error below
  }
  throw new AccessDenied("malformed");
}

/** Validates the token and returns the signed-in email (lowercase). */
export async function verifyAccessJwt(
  token: string,
  {
    issuer,
    audience,
    getKeys,
    now = Date.now(),
  }: {
    issuer: string;
    audience: string;
    getKeys: KeySource;
    now?: number;
  },
): Promise<{ email: string }> {
  const parts = token.split(".");
  if (parts.length !== 3) throw new AccessDenied("malformed");
  const [headerPart, payloadPart, signaturePart] = parts as [string, string, string];

  // RS256 only: rejects "none", HS256 and any other algorithm taken from the token itself
  const header = decodeJson(headerPart);
  if (header.alg !== "RS256" || typeof header.kid !== "string") {
    throw new AccessDenied("bad_header");
  }
  let key = (await getKeys({ refresh: false })).find((k) => k.kid === header.kid);
  key ??= (await getKeys({ refresh: true })).find((k) => k.kid === header.kid);
  if (!key || key.kty !== "RSA") throw new AccessDenied("unknown_key");

  const cryptoKey = await crypto.subtle.importKey(
    "jwk",
    { kty: "RSA", n: key.n, e: key.e, alg: "RS256", ext: true },
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    base64UrlToBytes(signaturePart),
    new TextEncoder().encode(`${headerPart}.${payloadPart}`),
  );
  if (!valid) throw new AccessDenied("bad_signature");

  const payload = decodeJson(payloadPart);
  const nowS = Math.floor(now / 1000);
  if (typeof payload.exp !== "number" || payload.exp <= nowS - LEEWAY_S) {
    throw new AccessDenied("expired");
  }
  for (const claim of ["nbf", "iat"] as const) {
    const value = payload[claim];
    if (value !== undefined && (typeof value !== "number" || value > nowS + LEEWAY_S)) {
      throw new AccessDenied("not_yet_valid");
    }
  }
  if (payload.iss !== issuer) throw new AccessDenied("bad_issuer");
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audiences.includes(audience)) throw new AccessDenied("bad_audience");
  // People only: Access service tokens don't carry an email
  if (typeof payload.email !== "string" || payload.email === "") {
    throw new AccessDenied("no_email");
  }
  return { email: payload.email.toLowerCase() };
}

/** How long the keys are cached, and the minimum interval between forced reads. */
const KEYS_TTL_MS = 60 * 60 * 1000;
const MIN_REFRESH_MS = 60 * 1000;

const keyCache = new Map<string, { keys: AccessKey[]; fetchedAt: number }>();

/** The team's public keys, from /cdn-cgi/access/certs, cached in memory. */
export function accessKeySource(teamDomain: string, fetcher: typeof fetch = fetch): KeySource {
  return async ({ refresh }) => {
    const cached = keyCache.get(teamDomain);
    const age = cached ? Date.now() - cached.fetchedAt : Infinity;
    if (cached && age < (refresh ? MIN_REFRESH_MS : KEYS_TTL_MS)) {
      return cached.keys;
    }
    const res = await fetcher(`${issuerFor(teamDomain)}/cdn-cgi/access/certs`);
    if (!res.ok) throw new AccessDenied("keys_unavailable");
    const body = (await res.json()) as { keys?: unknown };
    const keys = Array.isArray(body.keys)
      ? body.keys.filter(
          (k): k is AccessKey =>
            typeof k?.kid === "string" &&
            typeof k?.kty === "string" &&
            typeof k?.n === "string" &&
            typeof k?.e === "string",
        )
      : [];
    keyCache.set(teamDomain, { keys, fetchedAt: Date.now() });
    return keys;
  };
}
