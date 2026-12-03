import { describe, expect, it } from "vitest";
import { INTENSITIES, INTENSITY_KEYS } from "./goal";
import { MEAL_COUNTS, isMealCount } from "./meals";
import { isOneOf } from "./one-of";
import { MAX_MINUTES_OPTIONS, isMaxMinutes } from "./recipe-options";

describe("isOneOf", () => {
  it("aceita só valores da lista, com o mesmo tipo", () => {
    expect(isOneOf(["a", "b"], "a")).toBe(true);
    expect(isOneOf(["a", "b"], "c")).toBe(false);
    expect(isOneOf([1, 2], "1")).toBe(false);
    expect(isOneOf([1, 2], undefined)).toBe(false);
    expect(isOneOf([], "a")).toBe(false);
  });
});

describe("guardas do domínio", () => {
  it("isMealCount: de 2 a 6 refeições", () => {
    for (const count of MEAL_COUNTS) expect(isMealCount(count)).toBe(true);
    for (const value of [0, 1, 7, 2.5, "3", null]) expect(isMealCount(value)).toBe(false);
  });

  it("isMaxMinutes: só as opções de tempo", () => {
    for (const minutes of MAX_MINUTES_OPTIONS) expect(isMaxMinutes(minutes)).toBe(true);
    for (const value of [0, 15, 60, "10", null]) expect(isMaxMinutes(value)).toBe(false);
  });

  it("INTENSITY_KEYS tem todas as intensidades, pela ordem da tabela", () => {
    expect(INTENSITY_KEYS).toEqual(Object.keys(INTENSITIES));
  });
});
