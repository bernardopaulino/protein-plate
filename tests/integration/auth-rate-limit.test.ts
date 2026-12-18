import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { hashedRateLimitStorage } from "@/server/auth/rate-limit-storage";
import { rateLimit } from "@/server/db/auth-schema";
import { createTestD1, type TestD1 } from "./d1";

let t: TestD1;
beforeAll(async () => {
  t = await createTestD1();
});
afterAll(async () => {
  await t?.dispose();
});
beforeEach(async () => {
  await t.db.delete(rateLimit);
});

const SECRET = "ip-hash-secret-0123456789abcdef0123456789";
const KEY = "203.0.113.7|/sign-in/social";
const rule = { window: 60, max: 3 };

describe("limitador do Better Auth sem IP", () => {
  it("guarda só um hash: nem o IP nem o caminho aparecem na tabela", async () => {
    await hashedRateLimitStorage(t.db, SECRET).consume(KEY, rule);
    const rows = await t.db.select().from(rateLimit);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.key).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(rows)).not.toContain("203.0.113.7");
  });

  it("deixa passar até ao máximo, recusa a seguir e diz quando volta a abrir", async () => {
    let clock = 1_800_000_000_000;
    const storage = hashedRateLimitStorage(t.db, SECRET, () => clock);
    for (let i = 0; i < 3; i++) expect((await storage.consume(KEY, rule)).allowed).toBe(true);
    clock += 20_000;
    expect(await storage.consume(KEY, rule)).toEqual({ allowed: false, retryAfter: 40 });
    // The window elapses: counting starts again
    clock += 41_000;
    expect(await storage.consume(KEY, rule)).toEqual({ allowed: true, retryAfter: null });
  });

  it("pedidos em paralelo não passam o máximo", async () => {
    const storage = hashedRateLimitStorage(t.db, SECRET, () => 1_800_000_000_000);
    const results = await Promise.all(Array.from({ length: 8 }, () => storage.consume(KEY, rule)));
    expect(results.filter((r) => r.allowed)).toHaveLength(3);
  });

  it("chaves diferentes contam à parte", async () => {
    const storage = hashedRateLimitStorage(t.db, SECRET);
    for (let i = 0; i < 3; i++) await storage.consume(KEY, rule);
    expect((await storage.consume("198.51.100.2|/sign-in/social", rule)).allowed).toBe(true);
  });
});
