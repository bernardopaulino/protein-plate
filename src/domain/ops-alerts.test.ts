import { describe, expect, it } from "vitest";
import { ALERT_MIN_SAMPLE, opsAlerts } from "./ops-alerts";

describe("alertas do funcionamento", () => {
  it("sem nada fora do normal, nenhum alerta", () => {
    expect(opsAlerts([])).toEqual([]);
    expect(opsAlerts([{ "recipes.ok.new": 40, "recipes.ok.cached": 10, "auth.401": 30 }])).toEqual(
      [],
    );
  });

  it("qualquer erro do servidor, em qualquer dos dias, é um alerta", () => {
    expect(opsAlerts([{}, { "actions.error": 1 }])).toEqual(["server_errors"]);
    expect(opsAlerts([{ "auth.5xx": 2 }, {}])).toEqual(["server_errors"]);
  });

  it("falhas e lentas só contam acima da sua parte e com receitas suficientes para julgar", () => {
    // 1 of 3: 33%, but too few to say anything
    expect(opsAlerts([{ "recipes.ok.new": 2, "recipes.error.generation_failed": 1 }])).toEqual([]);
    // 1 of 20 is exactly 5%: not above
    expect(opsAlerts([{ "recipes.ok.new": 19, "recipes.error.generation_failed": 1 }])).toEqual([]);
    expect(
      opsAlerts([
        { "recipes.ok.new": 9 },
        { "recipes.ok.new": 9, "recipes.error.generation_failed": 2 },
      ]),
    ).toEqual(["recipes_failing"]);
    expect(opsAlerts([{ "recipes.ok.new": ALERT_MIN_SAMPLE, "recipes.slow": 2 }])).toEqual([
      "recipes_slow",
    ]);
    expect(opsAlerts([{ "recipes.ok.new": ALERT_MIN_SAMPLE - 1, "recipes.slow": 5 }])).toEqual([]);
  });

  it("o limite global atingido é um alerta, mesmo uma vez", () => {
    expect(opsAlerts([{ "recipes.error.service_unavailable": 1 }])).toEqual(["global_limit"]);
  });
});
