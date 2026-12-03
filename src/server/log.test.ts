import { afterEach, describe, expect, it, vi } from "vitest";
import { errorName, log, withContext } from "./log";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("registos estruturados", () => {
  it("uma linha JSON por evento, info por defeito", () => {
    const info = vi.spyOn(console, "log").mockImplementation(() => {});
    log({ msg: "recipe_generated", latencyMs: 812 });
    expect(info).toHaveBeenCalledWith('{"level":"info","msg":"recipe_generated","latencyMs":812}');
  });

  it("warn e error vão para a consola certa", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    log({ level: "warn", msg: "apple_revoke_failed" });
    log({ level: "error", msg: "env_invalid", fields: ["DB"] });
    expect(JSON.parse(String(warn.mock.calls[0]?.[0]))).toEqual({
      level: "warn",
      msg: "apple_revoke_failed",
    });
    expect(JSON.parse(String(error.mock.calls[0]?.[0]))).toEqual({
      level: "error",
      msg: "env_invalid",
      fields: ["DB"],
    });
  });

  it("withContext junta a rota e o pedido a cada evento", () => {
    const events: unknown[] = [];
    const requestLog = withContext({ route: "/api/recipes", requestId: "r1" }, (e) =>
      events.push(e),
    );
    requestLog({ msg: "recipe_cache_hit" });
    expect(events).toEqual([{ route: "/api/recipes", requestId: "r1", msg: "recipe_cache_hit" }]);
  });

  it("de um erro só sai o nome (a mensagem pode trazer dados do pedido)", () => {
    expect(errorName(new TypeError("email@exemplo.pt"))).toBe("TypeError");
    expect(errorName("texto")).toBe("unknown");
  });
});
