import { isCrossOrigin } from "./origin";

/** Maximum body size for recipe requests (closed fields only). */
export const BODY_MAX_BYTES = 4 * 1024;

/**
 * Reads the JSON of a request to the recipe routes: rejects other origins, large bodies (before
 * reading, via Content-Length, and after, for requests without it) and invalid JSON.
 */
export async function readRecipeBody(
  request: Request,
): Promise<{ ok: true; raw: unknown } | { ok: false; status: 400 | 403 | 413 }> {
  if (isCrossOrigin(request)) return { ok: false, status: 403 };
  if (Number(request.headers.get("content-length") ?? 0) > BODY_MAX_BYTES) {
    return { ok: false, status: 413 };
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).length > BODY_MAX_BYTES) return { ok: false, status: 413 };
  try {
    return { ok: true, raw: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, status: 400 };
  }
}
