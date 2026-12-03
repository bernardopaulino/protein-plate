import { describe, expect, it } from "vitest";
import { initialDraft } from "./draft";
import { parseSavedDraft } from "./use-saved-draft";

describe("rascunho guardado do formulário de boas-vindas", () => {
  const draft = initialDraft(null);
  const saved = (value: unknown) => JSON.stringify(value);

  it("repõe o rascunho e o passo desta pessoa", () => {
    expect(parseSavedDraft(saved({ userId: "u1", draft, step: 2 }), "u1")).toEqual({
      draft,
      step: 2,
    });
  });

  it("ignora o de outra conta, um vazio ou um que não é JSON", () => {
    expect(parseSavedDraft(saved({ userId: "u2", draft, step: 2 }), "u1")).toBeNull();
    expect(parseSavedDraft(null, "u1")).toBeNull();
    expect(parseSavedDraft("{", "u1")).toBeNull();
  });

  it("ignora um rascunho com outra forma (de uma versão anterior da app)", () => {
    const { healthConsent: _h, ...older } = draft;
    expect(parseSavedDraft(saved({ userId: "u1", draft: older, step: 1 }), "u1")).toBeNull();
    expect(
      parseSavedDraft(saved({ userId: "u1", draft: { ...draft, cookMinutes: 25 }, step: 1 }), "u1"),
    ).toBeNull();
    expect(parseSavedDraft(saved({ userId: "u1", draft, step: -1 }), "u1")).toBeNull();
  });
});
