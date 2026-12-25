"use client";

import { Check, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import type { Food } from "@/domain/food";
import { isMeal, type Meal } from "@/domain/meals";
import { Link, useRouter } from "@/i18n/navigation";
import { addToDayAction, addToDayContextAction, type AddToDayContext } from "@/server/actions/day";

const CTA = buttonVariants({ variant: "hero", size: "lg", className: "w-full" });

/**
 * "Adicionar a uma refeição" on the food's green block (public and static page): asks the account for
 * the person's meals and saves there. Without a session or a plan, the button is the next step;
 * with a food outside the restrictions, it says why. Every answer is one control high and its
 * space is held from the start, so nothing below moves when it arrives.
 */
export function AddToDay({ food, portionId }: { food: Food; portionId: string }) {
  const t = useTranslations("food");
  const tCommon = useTranslations("common");
  const [context, setContext] = useState<AddToDayContext | "loading" | "error">("loading");

  useEffect(() => {
    let active = true;
    addToDayContextAction({ foodId: food.id })
      .then((result) => active && setContext(result.ok ? result.data : "error"))
      .catch(() => active && setContext("error"));
    return () => {
      active = false;
    };
  }, [food.id]);

  return (
    <div className="mt-6 min-h-13">
      {context === "loading" ? null : context === "error" ? (
        <p>{tCommon("technicalError")}</p>
      ) : !context.signedIn ? (
        <Link className={CTA} href={`/entrar?next=${encodeURIComponent(`/alimentos/${food.id}`)}`}>
          {t("signInToAdd")}
        </Link>
      ) : !context.onboarded ? (
        <Link className={CTA} href="/comecar">
          {t("noGoalCta")}
        </Link>
      ) : !context.allowed ? (
        <p>{t("notForYou")}</p>
      ) : (
        <AddForm meals={context.meals} food={food} portionId={portionId} />
      )}
    </div>
  );
}

function AddForm({ meals, food, portionId }: { meals: Meal[]; food: Food; portionId: string }) {
  const t = useTranslations("food");
  const tm = useTranslations("meals");
  const tCommon = useTranslations("common");
  const [meal, setMeal] = useState(meals.find((m) => food.moments.includes(m)) ?? meals[0]);
  // What was added last: the message goes away once another meal or portion is chosen
  const [added, setAdded] = useState<{ meal: Meal; portionId: string } | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "error">("idle");
  const router = useRouter();

  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (!meal || status === "saving") return;
    setStatus("saving");
    const result = await addToDayAction({ meal, foodId: food.id, portionId, count: 1 }).catch(
      () => null,
    );
    setAdded(result?.ok ? { meal, portionId } : null);
    setStatus(result?.ok ? "idle" : "error");
    // "Back" to the meals shows the page as it was loaded: this clears it
    if (result?.ok) router.refresh();
  };

  return (
    <form aria-label={t("addToMeal")} onSubmit={(event) => void add(event)}>
      <div className="flex gap-2">
        <Select
          aria-label={t("chooseMeal")}
          value={meal}
          onChange={(e) => {
            if (isMeal(e.target.value)) setMeal(e.target.value);
          }}
          wrapperClassName="flex-1"
          className="h-13 text-base"
        >
          {meals.map((m) => (
            <option key={m} value={m}>
              {tm(m)}
            </option>
          ))}
        </Select>
        <Button
          type="submit"
          variant="hero"
          size="lg"
          className="shrink-0 px-5 text-base"
          disabled={status === "saving"}
        >
          {status === "saving" ? <Loader2 aria-hidden className="animate-spin" /> : null}
          {t("addButton")}
        </Button>
      </div>
      <div aria-live="polite">
        {status === "error" ? (
          <p className="pt-3">{tCommon("technicalError")}</p>
        ) : added && added.meal === meal && added.portionId === portionId ? (
          <p className="flex flex-wrap items-center gap-x-2 pt-2 font-semibold">
            <Check aria-hidden className="size-5 shrink-0" />
            <span className="flex-1">{t("added", { meal: tm(added.meal) })}</span>
            <Link
              href="/refeicoes"
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              {t("seeMeals")}
            </Link>
          </p>
        ) : null}
      </div>
    </form>
  );
}
