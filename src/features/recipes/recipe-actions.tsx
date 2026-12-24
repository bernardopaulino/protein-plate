"use client";

import { Bookmark, BookmarkCheck, Check, RefreshCw, Share2, Star, Utensils } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { isMeal, type Meal } from "@/domain/meals";
import { formatPortions } from "@/domain/protein";
import { Link } from "@/i18n/navigation";
import { HTML_LANG } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import {
  applyRecipeToDayAction,
  recipeStateAction,
  setRecipeFavoriteAction,
  setRecipeSavedAction,
  type RecipeState,
} from "@/server/actions/recipes";

/**
 * "Usar no meu almoço": picks the meal (the recipe's, if the person has it) and swaps it into the
 * day.
 */
function UseInDay({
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
  const selectId = useId();
  const [meal, setMeal] = useState<Meal>(meals.includes(recipeMeal) ? recipeMeal : meals[0]!);
  const [status, setStatus] = useState<"idle" | "saving" | "done" | "error">("idle");

  const apply = async () => {
    setStatus("saving");
    try {
      const result = await applyRecipeToDayAction({ recipeId, meal });
      setStatus(result.ok ? "done" : "error");
    } catch {
      setStatus("error");
    }
  };

  return (
    <section
      aria-labelledby={`${selectId}-title`}
      className="rounded-card border border-primary/40 bg-primary-soft/50 p-4"
    >
      <h2 id={`${selectId}-title`} className="flex items-center gap-2 font-bold">
        <Utensils aria-hidden className="size-5 text-primary" />
        {t("useTitle")}
      </h2>
      <p className="mt-1 text-sm text-muted">{t("useHint")}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label htmlFor={selectId} className="sr-only">
          {t("useMeal")}
        </label>
        <Select
          id={selectId}
          value={meal}
          onChange={(e) => {
            if (isMeal(e.target.value)) setMeal(e.target.value);
            setStatus("idle");
          }}
        >
          {meals.map((m) => (
            <option key={m} value={m}>
              {tm(m)}
            </option>
          ))}
        </Select>
        <Button onClick={apply} disabled={status === "saving"}>
          {t("useButton")}
        </Button>
      </div>
      <p
        aria-live="polite"
        className="mt-2 flex flex-wrap items-center gap-2 text-sm font-semibold"
      >
        {status === "done" ? (
          <>
            <Check aria-hidden className="size-4 text-primary" />
            <span>{t("useDone", { meal: tm(meal) })}</span>
            <Link href="/o-meu-dia" className="underline underline-offset-4">
              {t("seeDay")}
            </Link>
          </>
        ) : status === "error" ? (
          <span className="font-normal text-muted">{t("useError")}</span>
        ) : null}
      </p>
    </section>
  );
}

type SignedIn = Extract<RecipeState, { signedIn: true }>;

/**
 * Save, favorite, use in the day, share and generate another. The recipe page is the same for
 * everyone (public cache); the person's state comes afterwards, from the browser.
 */
export function RecipeActions({
  recipeId,
  recipeMeal,
  title,
  anotherHref,
}: {
  recipeId: string;
  recipeMeal: Meal;
  title: string;
  anotherHref: { pathname: string; query: Record<string, string> } | null;
}) {
  const t = useTranslations("recipes.detail");
  const locale = useLocale();
  const [state, setState] = useState<RecipeState | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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
  const change = async (
    next: Pick<SignedIn, "saved" | "favorite">,
    save: () => Promise<Partial<Pick<SignedIn, "saved" | "favorite">> | null>,
  ) => {
    if (!me) return;
    setMessage(null);
    setState({ ...me, ...next });
    const stored = await save().catch(() => null);
    setState(stored ? { ...me, ...next, ...stored } : me);
    if (!stored) setMessage(t("saveError"));
  };

  const toggleSaved = () => {
    if (!me) return;
    const saved = !me.saved;
    return change({ saved, favorite: saved && me.favorite }, async () => {
      const result = await setRecipeSavedAction({ recipeId, saved });
      return result.ok ? { saved: result.data, favorite: result.data && me.favorite } : null;
    });
  };

  const toggleFavorite = () => {
    if (!me) return;
    const favorite = !me.favorite;
    return change({ saved: me.saved || favorite, favorite }, async () => {
      const result = await setRecipeFavoriteAction({ recipeId, favorite });
      return result.ok ? result.data : null;
    });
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

  return (
    <div className="flex flex-col gap-4">
      {me?.topUp ? (
        <p className="font-semibold">
          {t("topUp", {
            food: me.topUp.name[locale].toLowerCase(),
            portion: formatPortions(me.topUp.count, me.topUp.portion[locale], HTML_LANG[locale]),
          })}
        </p>
      ) : null}
      {me && me.meals.length > 0 ? (
        <UseInDay recipeId={recipeId} recipeMeal={recipeMeal} meals={me.meals} />
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {me ? (
          <>
            <Button
              variant={me.saved ? "soft" : "secondary"}
              onClick={toggleSaved}
              aria-pressed={me.saved}
            >
              {me.saved ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />}
              {me.saved ? t("saved") : t("save")}
            </Button>
            <Button
              variant={me.favorite ? "soft" : "secondary"}
              onClick={toggleFavorite}
              aria-pressed={me.favorite}
            >
              <Star aria-hidden className={cn(me.favorite && "fill-accent")} />
              {me.favorite ? t("favorite") : t("markFavorite")}
            </Button>
          </>
        ) : state ? (
          <Link className={buttonVariants({ variant: "secondary" })} href="/entrar">
            <Bookmark aria-hidden />
            {t("loginToSave")}
          </Link>
        ) : null}
        <Button variant="secondary" onClick={share}>
          <Share2 aria-hidden />
          {t("share")}
        </Button>
        {anotherHref ? (
          <Link className={buttonVariants({ variant: "ghost" })} href={anotherHref}>
            <RefreshCw aria-hidden />
            {t("another")}
          </Link>
        ) : null}
        <p aria-live="polite" className="w-full text-sm text-muted">
          {message}
        </p>
      </div>
    </div>
  );
}
