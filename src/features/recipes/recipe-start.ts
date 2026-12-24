import { EQUIPMENT, type Equipment } from "@/domain/preferences";
import { isOneOf } from "@/domain/one-of";

/** What the person arrives with ("Cozinhar isto" in the day, "Gerar outra" on a recipe). */
export interface RecipeStart {
  choice: string | null;
  foods: string[];
  minutes: number | null;
  servings: number;
  /** Custom protein per serving; null = the meal's goal. */
  target: number | null;
  /** This recipe's equipment; null = the profile's. */
  equipment: Equipment[] | null;
  variant: number;
}

/** "Sem cozinhar" in the URL (an empty list would read as "not chosen"). */
export const NO_EQUIPMENT = "nenhum";

const isEquipment = (value: string): value is Equipment => isOneOf(EQUIPMENT, value);

/**
 * The form's starting point from the URL of `/receitas`: "Cozinhar isto" brings the meal and its
 * foods, "Gerar outra" repeats everything the recipe was made with. Unknown values are dropped here
 * or by the form.
 */
export function recipeStart(query: Record<string, string | string[] | undefined>): RecipeStart {
  const text = (key: string) => {
    const value = query[key];
    return typeof value === "string" && value !== "" ? value : null;
  };
  const target = Number(text("proteina"));
  const equipment = text("equipamento");
  const known = equipment?.split(",").filter(isEquipment) ?? [];
  return {
    choice: text("refeicao"),
    foods: text("alimentos")?.split(",").filter(Boolean).slice(0, 12) ?? [],
    minutes: Number(text("tempo")) || null,
    servings: Number(text("doses")) || 1,
    target: Number.isInteger(target) && target > 0 ? target : null,
    equipment: equipment === NO_EQUIPMENT ? [] : known.length > 0 ? known : null,
    variant: Number(text("variante")) || 1,
  };
}
