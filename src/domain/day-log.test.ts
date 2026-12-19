import { describe, expect, it } from "vitest";
import { FIXTURE_FOODS } from "./__fixtures__/foods";
import {
  addDays,
  daySnapshot,
  isCalendarDate,
  isLoggableDate,
  localDate,
  weekDates,
  weekWindow,
  WEEK_DAYS,
} from "./day-log";
import { defaultPortion, indexFoods } from "./food";
import { totalProtein } from "./protein";

const foods = indexFoods(FIXTURE_FOODS);
const NOON = Date.UTC(2026, 11, 18, 12);

describe("datas do registo", () => {
  it("só datas do calendário, no formato AAAA-MM-DD", () => {
    expect(isCalendarDate("2026-12-18")).toBe(true);
    expect(isCalendarDate("2028-02-29")).toBe(true);
    expect(isCalendarDate("2026-02-30")).toBe(false);
    expect(isCalendarDate("2026-13-01")).toBe(false);
    expect(isCalendarDate("18-12-2026")).toBe(false);
    expect(isCalendarDate("2026-12-18T00:00")).toBe(false);
  });

  it("anda dias para a frente e para trás, atravessando meses e anos", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("aceita hoje, ontem e amanhã em UTC (qualquer fuso), e mais nada", () => {
    expect(isLoggableDate("2026-12-18", NOON)).toBe(true);
    expect(isLoggableDate("2026-12-17", NOON)).toBe(true);
    expect(isLoggableDate("2026-12-19", NOON)).toBe(true);
    expect(isLoggableDate("2026-12-16", NOON)).toBe(false);
    expect(isLoggableDate("2026-12-20", NOON)).toBe(false);
    expect(isLoggableDate("2026-02-30", NOON)).toBe(false);
  });

  it("a semana são os 7 dias que acabam hoje, do mais antigo para hoje", () => {
    const week = weekDates("2027-01-02");
    expect(week).toHaveLength(WEEK_DAYS);
    expect(week[0]).toBe("2026-12-27");
    expect(week.at(-1)).toBe("2027-01-02");
  });

  it("o servidor lê os dias que cobrem a semana em qualquer fuso", () => {
    const window = weekWindow(NOON);
    expect(window[0]).toBe(weekDates("2026-12-17")[0]);
    expect(window.at(-1)).toBe("2026-12-19");
    expect(window).toHaveLength(WEEK_DAYS + 2);
  });

  it("a data local vem do fuso do browser", () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});

describe("fotografia do dia", () => {
  it("guarda só os campos do item e a proteína calculada pela app, a uma casa decimal", () => {
    const frango = foods.get("frango")!;
    const ovo = foods.get("ovo")!;
    const items = [
      {
        id: "a",
        meal: "almoco" as const,
        foodId: "frango",
        portionId: defaultPortion(frango).id,
        count: 1.5,
      },
      {
        id: "b",
        meal: "pequeno-almoco" as const,
        foodId: "ovo",
        portionId: defaultPortion(ovo).id,
        count: 2,
      },
    ];
    const snapshot = daySnapshot(items, foods);
    expect(snapshot.items).toEqual(items.map(({ id: _id, ...rest }) => rest));
    expect(snapshot.proteinG).toBe(Math.round(totalProtein(items, foods) * 10) / 10);
    expect(snapshot.proteinG).toBeGreaterThan(0);
  });
});
