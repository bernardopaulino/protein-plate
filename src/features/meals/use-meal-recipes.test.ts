// @vitest-environment happy-dom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MealRecipe } from "@/domain/contracts/recipe";
import type { RecipeDayJob } from "@/domain/contracts/recipe-response";
import type { Meal } from "@/domain/meals";
import { removeMealRecipesAction } from "@/server/actions/recipes";
import { initialOptions, type CookingProfile } from "./recipe-request";
import type { SaveStatus } from "./use-day";
import { useMealRecipes, type DayJob, type MealRecipes } from "./use-meal-recipes";

const router = { refresh: vi.fn(), push: vi.fn() };
vi.mock("@/i18n/navigation", () => ({ useRouter: () => router }));
vi.mock("next-intl", () => ({ useLocale: () => "pt" }));
vi.mock("@/server/actions/recipes", () => ({ removeMealRecipesAction: vi.fn() }));
const removeAction = vi.mocked(removeMealRecipesAction);
const request = vi.fn<(path: string, init?: RequestInit) => Promise<Response>>();

const cooking: CookingProfile = { cookMinutes: 20, equipment: ["stove"] };
const options = initialOptions(cooking);
const omelette: MealRecipe = {
  id: "omelete001",
  title: "Omelete",
  meal: "almoco",
  prepMinutes: 10,
  proteinPerServingG: 38,
  image: null,
  kcal: 400,
  servings: 1,
  variant: 1,
  customTargetG: null,
  equipment: ["stove"],
};

const flush = vi.fn<() => Promise<SaveStatus>>();

function render({ stored = {}, job = null }: { stored?: MealRecipes; job?: DayJob | null } = {}) {
  return renderHook(
    (props: { stored: MealRecipes }) => useMealRecipes({ ...props, job, cooking, flush }),
    { initialProps: { stored } },
  );
}

const bodies = () =>
  request.mock.calls.flatMap(([path, init]) =>
    init?.method === "POST" ? [[path, JSON.parse(String(init.body))]] : [],
  );
const jobAnswer = (meals: Extract<RecipeDayJob, { ok: true }>["meals"]) =>
  Response.json({ ok: true, done: meals.every((m) => m.status !== "pending"), meals });

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", request);
  request.mockReset();
  router.refresh.mockReset();
  router.push.mockReset();
  removeAction.mockReset();
  flush.mockReset().mockResolvedValue("saved");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("uma receita para uma refeição", () => {
  it("grava o que falta, pede com os alimentos da refeição e volta a ler a página", async () => {
    const order: string[] = [];
    flush.mockImplementation(async () => {
      order.push("gravar");
      return "saved";
    });
    request.mockImplementation(async () => {
      order.push("pedir");
      return Response.json({ ok: true, id: "abc", cached: false });
    });
    const { result } = render();
    let done = Promise.resolve();
    act(() => {
      done = result.current.generate("almoco", options, ["ovo", "tomate"]);
    });
    expect([...result.current.busy]).toEqual(["almoco"]);
    await act(() => done);
    expect(order).toEqual(["gravar", "pedir"]);
    expect(bodies()).toEqual([
      [
        "/api/v1/recipes",
        expect.objectContaining({ meal: "almoco", foodIds: ["ovo", "tomate"], variant: 1 }),
      ],
    ]);
    expect(router.refresh).toHaveBeenCalledTimes(1);
    expect(result.current.busy.size).toBe(0);
    expect(result.current.arrived).toEqual(["almoco"]);
  });

  it("com uma receita na refeição, pede outra variante", async () => {
    request.mockResolvedValue(Response.json({ ok: true, id: "abc", cached: false }));
    const { result } = render({ stored: { almoco: omelette } });
    await act(() => result.current.generate("almoco", options, ["ovo"]));
    expect(bodies()[0]?.[1]).toMatchObject({ variant: 2 });
  });

  it("se os alimentos não se gravaram, não pede nada (o estado da gravação já o diz)", async () => {
    flush.mockResolvedValue("conflict");
    const { result } = render();
    await act(() => result.current.generate("almoco", options, ["ovo"]));
    expect(request).not.toHaveBeenCalled();
    expect(result.current.busy.size).toBe(0);
    expect(result.current.problems.almoco).toBeUndefined();
  });

  it("uma recusa ou uma resposta estranha fica nessa refeição; sem sessão, vai entrar", async () => {
    const { result } = render();
    request.mockResolvedValueOnce(Response.json({ ok: false, code: "quota_exceeded" }));
    await act(() => result.current.generate("almoco", options, ["ovo"]));
    expect(result.current.problems).toEqual({ almoco: "quota_exceeded" });
    request.mockResolvedValueOnce(new Response("<html>502</html>"));
    await act(() => result.current.generate("jantar", options, []));
    expect(result.current.problems.jantar).toBe("generation_failed");
    expect(router.refresh).not.toHaveBeenCalled();
    request.mockResolvedValueOnce(Response.json({ ok: false, code: "unauthorized" }));
    await act(() => result.current.generate("jantar", options, []));
    expect(router.push).toHaveBeenCalledWith("/entrar?next=/refeicoes");
  });
});

describe("receitas para o dia todo", () => {
  const meals: Meal[] = ["almoco", "jantar"];

  it("cada refeição deixa de esperar quando a sua fica pronta; as que falham são ditas no fim", async () => {
    request
      .mockResolvedValueOnce(Response.json({ ok: true, jobId: "j1" }))
      .mockResolvedValueOnce(
        jobAnswer([
          { meal: "almoco", status: "ok", id: "abc" },
          { meal: "jantar", status: "pending" },
        ]),
      )
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(
        jobAnswer([
          { meal: "almoco", status: "ok", id: "abc" },
          { meal: "jantar", status: "failed", code: "generation_failed" },
        ]),
      );
    const { result } = render();
    await act(() => result.current.generateDay(meals));
    expect(bodies()).toEqual([["/api/v1/recipes/day", expect.objectContaining({ meals })]]);
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect([...result.current.busy]).toEqual(["jantar"]);
    expect(router.refresh).toHaveBeenCalledTimes(1);

    // One poll fails; the next one brings the end
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(result.current.dayBusy).toBe(false);
    expect(router.refresh).toHaveBeenCalledTimes(2);
    expect(result.current.arrived).toEqual(["almoco"]);
    expect(result.current.dayProblem).toEqual({ code: "generation_failed", meals: ["jantar"] });
    const calls = request.mock.calls.length;
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(request).toHaveBeenCalledTimes(calls);
  });

  it("sem quota para todas, diz quantas restam", async () => {
    request.mockResolvedValue(
      Response.json({ ok: false, code: "quota_exceeded", remaining: 1 }, { status: 429 }),
    );
    const { result } = render();
    await act(() => result.current.generateDay(meals));
    expect(result.current.dayBusy).toBe(false);
    expect(result.current.dayProblem).toMatchObject({
      code: "quota_exceeded",
      remaining: 1,
      meals,
    });
  });

  it("um pedido que já ia a meio quando a página abriu continua", async () => {
    request.mockResolvedValue(jobAnswer([{ meal: "jantar", status: "ok", id: "abc" }]));
    const { result } = render({ job: { id: "j1", meals: ["jantar"] } });
    expect(result.current.dayBusy).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(request).toHaveBeenCalledWith("/api/v1/recipes/day/j1", { cache: "no-store" });
    expect(result.current.dayBusy).toBe(false);
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });
});

describe("voltar aos alimentos", () => {
  it("vê-se logo; quando a página volta sem a receita, a mesma pode voltar a entrar", async () => {
    removeAction.mockResolvedValue({ ok: true, data: null });
    const { result, rerender } = render({ stored: { almoco: omelette } });
    let done = Promise.resolve();
    act(() => {
      done = result.current.remove(["almoco", "jantar"]);
    });
    expect(result.current.recipes).toEqual({});
    await act(() => done);
    // Only the meals that had a recipe
    expect(removeAction).toHaveBeenCalledWith({ meals: ["almoco"] });
    expect(router.refresh).toHaveBeenCalledTimes(1);
    rerender({ stored: {} });
    rerender({ stored: { almoco: omelette } });
    expect(result.current.recipes).toEqual({ almoco: omelette });
  });

  it("se falhar, a receita volta e a refeição diz porquê", async () => {
    removeAction.mockRejectedValue(new Error("offline"));
    const { result } = render({ stored: { almoco: omelette } });
    await act(() => result.current.remove(["almoco"]));
    expect(result.current.recipes).toEqual({ almoco: omelette });
    expect(result.current.problems).toEqual({ almoco: "not_changed" });
  });
});
