"use client";

import { Check, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Meal } from "@/domain/meals";
import { Link } from "@/i18n/navigation";
import { applyRecipeDayAction } from "@/server/actions/recipes";

/** "Pôr o dia todo no meu dia": each meal becomes one serving of its recipe. On the hero block. */
export function ApplyDay({ recipes }: { recipes: { recipeId: string; meal: Meal }[] }) {
  const t = useTranslations("recipes.dayView");
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");

  const apply = async () => {
    setStatus("loading");
    const result = await applyRecipeDayAction({ recipes }).catch(() => null);
    setStatus(result?.ok ? "done" : "error");
  };

  return (
    <div className="mt-5">
      {status !== "done" ? (
        <Button
          variant="hero"
          size="lg"
          className="w-full px-3 whitespace-normal"
          onClick={() => void apply()}
          disabled={status === "loading"}
        >
          {status === "loading" ? <Loader2 aria-hidden className="animate-spin" /> : null}
          {t("apply")}
        </Button>
      ) : null}
      <div aria-live="polite">
        {status === "done" ? (
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            <Check aria-hidden className="size-5" />
            {t("applied")}
            <Link href="/o-meu-dia" className="underline underline-offset-4">
              {t("seeDay")}
            </Link>
          </p>
        ) : (
          <p className="mt-3 text-hero-muted">
            {t(status === "error" ? "applyError" : "applyHint")}
          </p>
        )}
      </div>
    </div>
  );
}
