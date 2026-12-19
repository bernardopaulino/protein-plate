import { describe, expect, it } from "vitest";
import { BODY_MAX_BYTES, readRecipeBody } from "./read-body";

const URL = "http://localhost:8787/api/recipes";

function chunked(parts: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  let i = 0;
  return new ReadableStream({
    pull(controller) {
      if (i < parts.length) controller.enqueue(encoder.encode(parts[i++]));
      else controller.close();
    },
  });
}

function post(body: BodyInit, headers: Record<string, string> = {}) {
  return new Request(URL, { method: "POST", body, headers, duplex: "half" } as RequestInit);
}

describe("readRecipeBody", () => {
  it("lê JSON válido", async () => {
    expect(await readRecipeBody(post('{"meal":"almoco"}'))).toEqual({
      ok: true,
      raw: { meal: "almoco" },
    });
  });

  it("recusa JSON inválido com 400", async () => {
    expect(await readRecipeBody(post("{"))).toEqual({ ok: false, status: 400 });
  });

  it("recusa pelo Content-Length antes de ler", async () => {
    const request = post("{}", { "content-length": String(BODY_MAX_BYTES + 1) });
    expect(await readRecipeBody(request)).toEqual({ ok: false, status: 413 });
  });

  it("sem Content-Length, para de ler ao passar o limite", async () => {
    let pulled = 0;
    const big = "x".repeat(1024);
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        controller.enqueue(encoder.encode(big));
      },
    });
    expect(await readRecipeBody(post(stream))).toEqual({ ok: false, status: 413 });
    expect(pulled).toBeLessThanOrEqual(BODY_MAX_BYTES / 1024 + 2);
  });

  it("junta um corpo em vários pedaços", async () => {
    expect(await readRecipeBody(post(chunked(['{"me', 'al":"', 'jantar"}'])))).toEqual({
      ok: true,
      raw: { meal: "jantar" },
    });
  });

  it("recusa outra origem com 403", async () => {
    const request = post("{}", { origin: "https://evil.example" });
    expect(await readRecipeBody(request)).toEqual({ ok: false, status: 403 });
  });
});
