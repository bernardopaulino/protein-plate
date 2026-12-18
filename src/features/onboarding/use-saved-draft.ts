"use client";

import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { z } from "zod/mini";
import { intensitySchema, mealSchema, slugSchema } from "@/domain/contracts/common";
import { ALLERGENS } from "@/domain/food";
import { DIETS, EQUIPMENT } from "@/domain/preferences";
import { MAX_MINUTES_OPTIONS } from "@/domain/recipe-options";
import type { Draft } from "./draft";

const DRAFT_KEY = "protein-plate:onboarding";

// What a previous visit left in sessionStorage: checked before use, because an older version of the
// app may have saved a draft with a different shape (a draft that doesn't match is just dropped)
const savedDraftSchema = z.object({
  userId: z.string(),
  step: z.int().check(z.gte(0)),
  draft: z.object({
    weightText: z.string(),
    weightConfirmed: z.boolean(),
    manual: z.boolean(),
    manualText: z.string(),
    intensity: intensitySchema,
    meals: z.array(mealSchema),
    trains: z.boolean(),
    preWorkoutMeal: z.nullable(mealSchema),
    postWorkoutMeal: z.nullable(mealSchema),
    diet: z.enum(DIETS),
    allergies: z.array(z.enum(ALLERGENS)),
    likedFoods: z.array(slugSchema),
    cookMinutes: z.literal(MAX_MINUTES_OPTIONS),
    equipment: z.array(z.enum(EQUIPMENT)),
    healthConsent: z.boolean(),
  }) satisfies z.ZodMiniType<Draft>,
});

/** The saved draft, if it is this person's and still has the current shape. */
export function parseSavedDraft(
  raw: string | null,
  userId: string,
): { draft: Draft; step: number } | null {
  if (!raw) return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const saved = savedDraftSchema.safeParse(json);
  if (!saved.success || saved.data.userId !== userId) return null;
  return { draft: saved.data.draft, step: saved.data.step };
}

function readSavedDraft(userId: string): { draft: Draft; step: number } | null {
  try {
    return parseSavedDraft(sessionStorage.getItem(DRAFT_KEY), userId);
  } catch {
    // Storage blocked: start from the beginning
    return null;
  }
}

/** Forgets the draft (after the preferences are saved). */
export function clearSavedDraft(): void {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
}

/**
 * Keeps the onboarding form draft in sessionStorage and restores it after hydration. Only in
 * "onboarding" mode and until the save finishes.
 */
export function useSavedDraft({
  enabled,
  userId,
  draft,
  index,
  setDraft,
  setIndex,
  stepCount,
}: {
  enabled: boolean;
  userId: string;
  draft: Draft;
  index: number;
  setDraft: Dispatch<SetStateAction<Draft>>;
  setIndex: Dispatch<SetStateAction<number>>;
  stepCount: number;
}) {
  const restored = useRef(false);

  // A refresh midway keeps what was already chosen (only in this tab and this account)
  useEffect(() => {
    if (restored.current || !enabled) return;
    restored.current = true;
    const saved = readSavedDraft(userId);
    if (saved) {
      setDraft(saved.draft);
      setIndex(Math.min(saved.step, stepCount - 1));
    }
  }, [enabled, userId, setDraft, setIndex, stepCount]);

  useEffect(() => {
    if (!enabled) return;
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ userId, draft, step: index }));
    } catch {
      // storage blocked: carry on without saving
    }
  }, [draft, index, enabled, userId]);
}
