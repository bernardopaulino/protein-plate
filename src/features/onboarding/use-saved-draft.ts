"use client";

import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { STEPS, type Draft } from "./draft";

const DRAFT_KEY = "protein-plate:onboarding";

function readSavedDraft(userId: string): { draft: Draft; step: number } | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as { userId: string; draft: Draft; step: number };
    return saved.userId === userId ? { draft: saved.draft, step: saved.step } : null;
  } catch {
    return null;
  }
}

/** Esquece o rascunho (depois de gravar as preferências). */
export function clearSavedDraft(): void {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignorar
  }
}

/**
 * Guarda o rascunho do formulário de boas-vindas no sessionStorage e repõe-no depois da hidratação.
 * Só no modo "onboarding" e até a gravação acabar.
 */
export function useSavedDraft({
  enabled,
  userId,
  draft,
  index,
  setDraft,
  setIndex,
}: {
  enabled: boolean;
  userId: string;
  draft: Draft;
  index: number;
  setDraft: Dispatch<SetStateAction<Draft>>;
  setIndex: Dispatch<SetStateAction<number>>;
}) {
  const restored = useRef(false);

  // Um refresh a meio não perde o que já foi escolhido (só nesta aba e nesta conta)
  useEffect(() => {
    if (restored.current || !enabled) return;
    restored.current = true;
    const saved = readSavedDraft(userId);
    if (saved) {
      setDraft(saved.draft);
      setIndex(Math.min(saved.step, STEPS.length - 1));
    }
  }, [enabled, userId, setDraft, setIndex]);

  useEffect(() => {
    if (!enabled) return;
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ userId, draft, step: index }));
    } catch {
      // armazenamento bloqueado: segue sem guardar
    }
  }, [draft, index, enabled, userId]);
}
