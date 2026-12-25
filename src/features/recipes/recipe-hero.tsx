"use client";

import { Bookmark, Check, Loader2, Share2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { HeroBar, ScreenHero } from "@/components/layout/screen-hero";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { isMeal, type Meal } from "@/domain/meals";
import { formatPortions } from "@/domain/protein";
import { Link, useRouter } from "@/i18n/navigation";
import { HTML_LANG } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import {
  putRecipeInMealAction,
  recipeStateAction,
  setRecipeSavedAction,
  type RecipeState,
} from "@/server/actions/recipes";

/** Main action: green on the phone's bottom bar, light on the hero block from md up. */
const ACTION = "md:bg-on-hero md:text-hero";

/** "Usar receita": it becomes the recipe of one of the person's meals. */
function UseInMeal({
  recipeId,
  recipeMeal,
  meals,
}: {
  recipeId: string;
  recipeMeal: Meal;
  meals: Meal[];
}) {
  const t = useTranslations("recipes.detail");
  const tm = useTranslations("meals");
  const [meal, setMeal] = useState<Meal>(meals.includes(recipeMeal) ? recipeMeal : meals[0]!);
  const [status, setStatus] = useState<"idle" | "saving" | "done" | "error">("idle");
  const router = useRouter();

  const use = async () => {
    setStatus("saving");
    const result = await putRecipeInMealAction({ recipeId, meal }).catch(() => null);
    setStatus(result?.ok ? "done" : "error");
    // "Back" to the meals shows the page as it was loaded: this clears it
    if (result?.ok) router.refresh();
  };

  return (
    <>
      {status === "done" ? null : (
        <div className="flex gap-2">
          <Select
            aria-label={t("useMeal")}
            value={meal}
            onChange={(e) => {
              if (isMeal(e.target.value)) setMeal(e.target.value);
              setStatus("idle");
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
            size="lg"
            className={cn("shrink-0 px-5 text-base", ACTION)}
            onClick={() => void use()}
            disabled={status === "saving"}
          >
            {status === "saving" ? <Loader2 aria-hidden className="animate-spin" /> : null}
            {t("useButton")}
          </Button>
        </div>
      )}
      <div aria-live="polite">
        {status === "done" ? (
          <p className="flex min-h-13 flex-wrap items-center gap-x-3 font-semibold">
            <Check aria-hidden className="size-5 shrink-0 text-primary md:text-on-hero" />
            <span className="flex-1">{t("useDone", { meal: tm(meal) })}</span>
            <Link
              href="/refeicoes"
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              {t("seeMeals")}
            </Link>
          </p>
        ) : status === "error" ? (
          <p className="mt-2">{t("useError")}</p>
        ) : null}
      </div>
    </>
  );
}

/**
 * The top of a recipe: saving and sharing, what the page says about it (`children`) and, when it
 * isn't in one of the person's meals yet, "Usar receita", fixed at the bottom on phones. The recipe
 * page is the same for everyone (public cache); the person's state comes afterwards, from the
 * browser.
 */
export function RecipeHero({
  recipeId,
  recipeMeal,
  title,
  short,
  children,
}: {
  recipeId: string;
  recipeMeal: Meal;
  title: string;
  /** Below the meal's goal: what to eat with it comes with the person's state. */
  short: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("recipes.detail");
  const tn = useTranslations("nav");
  const tf = useTranslations("food");
  const locale = useLocale();
  const [state, setState] = useState<RecipeState | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    let active = true;
    recipeStateAction({ recipeId })
      .then((r) => {
        if (active && r.ok) setState(r.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [recipeId]);

  const me = state?.signedIn === true ? state : null;

  /** Shows the change at once; if it can't be saved, goes back and says so. */
  const toggleSaved = async () => {
    if (!me) return;
    const saved = !me.saved;
    setMessage(null);
    setState({ ...me, saved });
    const result = await setRecipeSavedAction({ recipeId, saved }).catch(() => null);
    setState(result?.ok ? { ...me, saved: result.data } : me);
    if (result?.ok) router.refresh();
    else setMessage(t("saveError"));
  };

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // canceled: copy the link
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage(t("copied"));
    } catch {
      setMessage(url);
    }
  };

  const icon =
    "grid size-11 shrink-0 place-items-center rounded-full transition-colors duration-200 hover:bg-hero-track";

  return (
    <ScreenHero>
      <HeroBar back={{ href: "/refeicoes", label: tn("meals") }}>
        <p
          aria-live="polite"
          className="min-w-0 self-center pr-1 text-right text-sm leading-tight break-words text-hero-muted"
        >
          {message}
        </p>
        <button type="button" onClick={() => void share()} aria-label={t("share")} className={icon}>
          <Share2 aria-hidden className="size-5" />
        </button>
        {me ? (
          <button
            type="button"
            onClick={() => void toggleSaved()}
            aria-pressed={me.saved}
            aria-label={t("save")}
            className={icon}
          >
            <Bookmark aria-hidden className={cn("size-5", me.saved && "fill-current")} />
          </button>
        ) : null}
      </HeroBar>
      {children}
      {short ? (
        // Holds its line from the start, so the ingredients don't move when it arrives
        <p className="mt-1 min-h-6">
          {me?.topUp
            ? t("topUp", {
                food: me.topUp.name[locale].toLowerCase(),
                portion: formatPortions(
                  me.topUp.count,
                  me.topUp.portion[locale],
                  HTML_LANG[locale],
                ),
              })
            : null}
        </p>
      ) : null}

      {/* Most visits come from the meal that has it: the bar only shows when it has something */}
      {!state || me?.inUse ? null : (
        <div className="max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-40 max-md:border-t max-md:border-border max-md:bg-bg max-md:px-4 max-md:pt-3 max-md:pb-[calc(0.75rem+env(safe-area-inset-bottom))] max-md:text-text md:mt-6">
          {!me ? (
            <Link
              className={buttonVariants({ size: "lg", className: cn("w-full", ACTION) })}
              href={`/entrar?next=${encodeURIComponent(`/receitas/${recipeId}`)}`}
            >
              {t("loginToUse")}
            </Link>
          ) : me.meals.length === 0 ? (
            <Link
              className={buttonVariants({ size: "lg", className: cn("w-full", ACTION) })}
              href="/comecar"
            >
              {tf("noGoalCta")}
            </Link>
          ) : !me.allowed ? (
            <p className="flex min-h-13 items-center">{t("notForYou")}</p>
          ) : (
            <UseInMeal recipeId={recipeId} recipeMeal={recipeMeal} meals={me.meals} />
          )}
        </div>
      )}
    </ScreenHero>
  );
}
