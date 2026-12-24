import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n/navigation", () => ({ redirect: vi.fn() }));
vi.mock("../db/client", () => ({ getDb: vi.fn() }));
vi.mock("./session", () => ({ getSession: vi.fn() }));

const { safeNext } = await import("./guard");

describe("para onde se volta depois de entrar", () => {
  it("aceita caminhos da app, também o de uma receita (com maiúsculas no id)", () => {
    expect(safeNext("/receitas")).toBe("/receitas");
    expect(safeNext("/receitas/57B4BDwg8w")).toBe("/receitas/57B4BDwg8w");
  });

  it("nunca sai do site", () => {
    for (const next of [
      "https://example.com",
      "//example.com",
      "/\\example.com",
      "/receitas?x=//example.com",
      "receitas",
      "",
      undefined,
      ["/receitas"],
      `/${"a".repeat(90)}`,
    ]) {
      expect(safeNext(next)).toBe("/o-meu-dia");
    }
  });
});
