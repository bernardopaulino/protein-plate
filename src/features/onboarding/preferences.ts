import type { ClientProfile, PreferencesInput } from "@/domain/contracts/profile";
import type { FoodIndex } from "@/domain/food";
import { selectionOf } from "@/domain/food-groups";
import {
  MIN_LIKED_PROTEINS,
  allowedFoods,
  proteinCount,
  suggestedLikedFoods,
} from "@/domain/preferences";
import { initialDraft, likedForDraft, toInput, type Draft, type Preference } from "./draft";

/* "As minhas preferências": each line edits and saves its own part, the rest stays as it was. */

/**
 * The saved preferences, ready to edit one of them. The welcome form asks once for consent to keep
 * the weight and the allergies; here each is edited alone, so the checkbox only starts ticked when
 * that same data is already in the account.
 */
export function draftToEdit(part: Preference, profile: ClientProfile): Draft {
  const draft = initialDraft(profile);
  if (part === "goal") return { ...draft, healthConsent: profile.weightKg !== null };
  if (part === "restrictions") return { ...draft, healthConsent: profile.allergies.length > 0 };
  return draft;
}

export interface LikedChange {
  liked: string[];
  /** Protein sources the app adds because the new restrictions left too few. */
  added: string[];
}

/**
 * The liked foods after changing the diet or the allergies. Whoever eats everything keeps eating
 * everything (that they can now); otherwise the excluded foods leave and, if fewer protein sources
 * than the minimum are left, the easiest ones come in.
 */
export function likedAfterRestrictions(
  draft: Draft,
  profile: ClientProfile,
  foods: FoodIndex,
): LikedChange {
  const listed = [...foods.values()].filter((f) => f.role !== "pantry");
  const before = allowedFoods(listed, profile).map((f) => f.id);
  if (selectionOf(before, new Set(profile.likedFoods)) === "all")
    return { liked: allowedFoods(listed, draft).map((f) => f.id), added: [] };

  const kept = likedForDraft(draft, foods);
  const missing = MIN_LIKED_PROTEINS - proteinCount(kept, foods);
  if (missing <= 0) return { liked: kept, added: [] };
  const added = suggestedLikedFoods(
    listed.filter((f) => !kept.includes(f.id)),
    draft,
    missing,
  );
  return { liked: [...kept, ...added], added };
}

/** What each line changes in the request. */
function changesOf(
  part: Preference,
  draft: Draft,
  profile: ClientProfile,
  foods: FoodIndex,
): Partial<PreferencesInput> {
  const edited = toInput(draft, foods);
  switch (part) {
    case "goal":
      return {
        weightKg: edited.weightKg,
        intensity: edited.intensity,
        manualTargetG: edited.manualTargetG,
      };
    case "meals":
      return {
        meals: edited.meals,
        preWorkoutMeal: edited.preWorkoutMeal,
        postWorkoutMeal: edited.postWorkoutMeal,
      };
    case "restrictions":
      return {
        diet: edited.diet,
        allergies: edited.allergies,
        likedFoods: likedAfterRestrictions(draft, profile, foods).liked,
      };
    case "foods":
      return { likedFoods: edited.likedFoods };
    case "kitchen":
      return { equipment: edited.equipment, cookMinutes: edited.cookMinutes };
  }
}

/** The request to save one line: its own fields from the draft, everything else as stored. */
export function inputFor(
  part: Preference,
  draft: Draft,
  profile: ClientProfile,
  foods: FoodIndex,
): PreferencesInput {
  const next = {
    ...toInput(initialDraft(profile), foods),
    ...changesOf(part, draft, profile, foods),
  };
  // Both only get here with consent: asked for in this form, or given when they were stored
  return { ...next, healthConsent: next.weightKg !== null || next.allergies.length > 0 };
}
