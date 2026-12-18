import { isCrossOrigin } from "./origin";

/** Maximum body size for recipe requests (closed fields only). */
export const BODY_MAX_BYTES = 4 * 1024;

/**
 * Reads the JSON of a request to the recipe routes: rejects other origins, large bodies (before
 * reading, via Content-Length, and while reading, for chunked requests without it: the stream stops
 * at the limit instead of buffering the whole body first) and invalid JSON.
 */
export async function readRecipeBody(
  request: Request,
): Promise<{ ok: true; raw: unknown } | { ok: false; status: 400 | 403 | 413 }> {
  if (isCrossOrigin(request)) return { ok: false, status: 403 };
  if (Number(request.headers.get("content-length") ?? 0) > BODY_MAX_BYTES) {
    return { ok: false, status: 413 };
  }
  const text = await readCapped(request, BODY_MAX_BYTES);
  if (text === null) return { ok: false, status: 413 };
  try {
    return { ok: true, raw: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, status: 400 };
  }
}

/** The body as text, or null as soon as it goes past `max` bytes (the rest is never read). */
async function readCapped(request: Request, max: number): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}
