// @vitest-environment happy-dom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SaveDayOutcome } from "@/domain/contracts/account";
import { FIXTURE_FOODS } from "@/domain/__fixtures__/foods";
import type { PlanItem } from "@/domain/protein";
import { saveDayAction } from "@/server/actions/day";
import type { Result } from "@/server/actions/shared";
import { SAVE_DEBOUNCE_MS, tab, useDay } from "./use-day";

vi.mock("@/server/actions/day", () => ({ saveDayAction: vi.fn() }));
const save = vi.mocked(saveDayAction);

const saved = (revision: number): Result<SaveDayOutcome> => ({
  ok: true,
  data: { status: "saved", revision },
});

/** A save that only answers when the test says so (to hold one request in flight). */
function pending() {
  let resolve: (value: Result<SaveDayOutcome>) => void = () => {};
  const promise = new Promise<Result<SaveDayOutcome>>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

const chicken: PlanItem = {
  id: "a",
  meal: "almoco",
  foodId: "frango",
  portionId: "frango:peito",
  count: 1,
};

function renderDay(onOutdated?: () => void) {
  const loaded = { initialItems: [chicken], initialRevision: 3 };
  return renderHook(
    (day: typeof loaded) =>
      useDay({
        ...day,
        onOutdated,
        profile: {
          dailyTargetG: 120,
          meals: ["almoco", "jantar"],
          preWorkoutMeal: null,
          postWorkoutMeal: null,
        },
        personal: { foods: FIXTURE_FOODS, preferred: new Set() },
      }),
    { initialProps: loaded },
  );
}

/** The counts sent in each save, in order. */
const sentCounts = () =>
  save.mock.calls.map(([input]) => (input as { items: PlanItem[] }).items.map((i) => i.count));
const sentRevisions = () =>
  save.mock.calls.map(([input]) => (input as { revision: number }).revision);

beforeEach(() => {
  vi.useFakeTimers();
  tab.savedRevision = 0;
  // Unmounting saves whatever is pending, so every test needs an answer by default
  save.mockReset().mockResolvedValue(saved(1));
});

afterEach(() => {
  // Without vitest globals, Testing Library does not unmount by itself between tests
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("useDay: gravar o dia", () => {
  it("o ecrã muda logo e uma rajada de mudanças sai num só pedido, com o último dia", async () => {
    save.mockResolvedValue(saved(4));
    const { result } = renderDay();

    act(() => result.current.setCount("a", 1.5));
    act(() => result.current.setCount("a", 2));
    expect(result.current.items[0]?.count).toBe(2);
    expect(result.current.status).toBe("saving");
    expect(save).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(SAVE_DEBOUNCE_MS));
    expect(sentCounts()).toEqual([[2]]);
    expect(sentRevisions()).toEqual([3]);
    expect(result.current.status).toBe("saved");
  });

  it("um pedido de cada vez; quando acaba, segue o dia mais recente com a revisão nova", async () => {
    const first = pending();
    save.mockReturnValueOnce(first.promise).mockResolvedValue(saved(5));
    const { result } = renderDay();

    act(() => result.current.setCount("a", 1.5));
    await act(() => vi.advanceTimersByTimeAsync(SAVE_DEBOUNCE_MS));
    // Two more changes while the first save is still going: no second request yet
    act(() => result.current.setCount("a", 2));
    act(() => result.current.setCount("a", 2.5));
    await act(() => vi.advanceTimersByTimeAsync(SAVE_DEBOUNCE_MS));
    expect(save).toHaveBeenCalledTimes(1);

    await act(async () => first.resolve(saved(4)));
    expect(sentCounts()).toEqual([[1.5], [2.5]]);
    expect(sentRevisions()).toEqual([3, 4]);
    expect(result.current.status).toBe("saved");
  });

  it("se falhar, mostra o erro e 'Tentar outra vez' envia o mesmo dia", async () => {
    save.mockRejectedValueOnce(new Error("offline")).mockResolvedValue(saved(4));
    const { result } = renderDay();

    act(() => result.current.setCount("a", 2));
    await act(() => vi.advanceTimersByTimeAsync(SAVE_DEBOUNCE_MS));
    expect(result.current.status).toBe("error");

    await act(async () => void (await result.current.flush()));
    expect(sentCounts()).toEqual([[2], [2]]);
    expect(result.current.status).toBe("saved");
  });

  it("uma recusa do servidor também fica para 'Tentar outra vez'", async () => {
    save.mockResolvedValueOnce({ ok: false, code: "invalid" });
    const { result } = renderDay();

    act(() => result.current.setCount("a", 2));
    await act(() => vi.advanceTimersByTimeAsync(SAVE_DEBOUNCE_MS));
    expect(result.current.status).toBe("error");
  });

  it("conflito: mostra o dia que outra aba gravou e a próxima mudança parte dele", async () => {
    const theirs: PlanItem = { ...chicken, id: "b", count: 3 };
    save
      .mockResolvedValueOnce({
        ok: true,
        data: { status: "conflict", items: [theirs], revision: 7 },
      })
      .mockResolvedValue(saved(8));
    const { result } = renderDay();

    act(() => result.current.setCount("a", 2));
    await act(() => vi.advanceTimersByTimeAsync(SAVE_DEBOUNCE_MS));
    expect(result.current.status).toBe("conflict");
    expect(result.current.items).toEqual([theirs]);

    act(() => result.current.setCount("b", 3.5));
    await act(() => vi.advanceTimersByTimeAsync(SAVE_DEBOUNCE_MS));
    expect(sentCounts()).toEqual([[2], [3.5]]);
    expect(sentRevisions()).toEqual([3, 7]);
    expect(result.current.status).toBe("saved");
  });

  it("quem precisa do dia gravado espera por ele, também com um pedido a meio", async () => {
    const first = pending();
    save.mockReturnValueOnce(first.promise).mockResolvedValue(saved(5));
    const { result } = renderDay();
    expect(await result.current.flush()).toBe("saved");
    expect(save).not.toHaveBeenCalled();

    act(() => result.current.setCount("a", 1.5));
    await act(() => vi.advanceTimersByTimeAsync(SAVE_DEBOUNCE_MS));
    act(() => result.current.setCount("a", 2));
    let outcome = "";
    act(() => void result.current.flush().then((status) => (outcome = status)));
    expect(outcome).toBe("");
    await act(async () => first.resolve(saved(4)));
    expect(outcome).toBe("saved");
    expect(sentCounts()).toEqual([[1.5], [2]]);
  });

  it("ao esconder a aba ou sair da página, grava logo o que falta", async () => {
    save.mockResolvedValue(saved(4));
    const { result, unmount } = renderDay();

    act(() => result.current.setCount("a", 2));
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    await act(async () => document.dispatchEvent(new Event("visibilitychange")));
    expect(sentCounts()).toEqual([[2]]);

    act(() => result.current.setCount("a", 2.5));
    unmount();
    await act(async () => {});
    expect(sentCounts()).toEqual([[2], [2.5]]);
  });

  it("ao sair, avisa que a página ficou para trás, só se alguma coisa mudou", async () => {
    const same = vi.fn();
    renderDay(same).unmount();
    await act(async () => {});
    expect(same).not.toHaveBeenCalled();

    save.mockResolvedValue(saved(4));
    const changed = vi.fn();
    const { result, unmount } = renderDay(changed);
    act(() => result.current.setCount("a", 2));
    unmount();
    expect(changed).not.toHaveBeenCalled();
    await act(async () => {});
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it("ao voltar a uma cópia antiga da página, pede-a outra vez", async () => {
    save.mockResolvedValue(saved(4));
    const { result, unmount } = renderDay();
    act(() => result.current.setCount("a", 2));
    unmount();
    await act(async () => {});

    // The same props as before the change, as "back" can bring them
    const outdated = vi.fn();
    const { result: back, rerender } = renderDay(outdated);
    expect(outdated).toHaveBeenCalledTimes(1);
    rerender({ initialItems: [{ ...chicken, count: 2 }], initialRevision: 4 });
    expect(back.current.items[0]?.count).toBe(2);
    expect(outdated).toHaveBeenCalledTimes(1);
  });

  it("a página volta a carregar com um dia mais recente: mostra-o, sem perder o que está por gravar", async () => {
    save.mockResolvedValue(saved(6));
    const { result, rerender } = renderDay();
    const newer = { initialItems: [{ ...chicken, count: 3 }], initialRevision: 5 };
    rerender(newer);
    expect(result.current.items[0]?.count).toBe(3);

    act(() => result.current.setCount("a", 3.5));
    rerender({ initialItems: [chicken], initialRevision: 9 });
    expect(result.current.items[0]?.count).toBe(3.5);
    await act(() => vi.advanceTimersByTimeAsync(SAVE_DEBOUNCE_MS));
    expect(sentRevisions()).toEqual([5]);
  });

  it("'Outras opções' troca para o dia exemplo da pessoa e grava-o", async () => {
    save.mockResolvedValue(saved(4));
    const { result } = renderDay();
    expect(result.current.isExample).toBe(false);

    act(() => result.current.otherOptions());
    expect(result.current.isExample).toBe(true);
    expect(result.current.items.length).toBeGreaterThan(0);
    await act(() => vi.advanceTimersByTimeAsync(SAVE_DEBOUNCE_MS));
    expect(save).toHaveBeenCalledTimes(1);

    act(() => result.current.remove(result.current.items[0]?.id ?? ""));
    expect(result.current.isExample).toBe(false);
  });
});
