"use client";

import { ChevronRight, Ellipsis } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Link } from "@/i18n/navigation";

const ROW = "flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left font-semibold";

/**
 * What is not needed every day, behind one button: calories, the preferences and a new example day
 * (which asks first when it would replace the person's own day).
 */
export function DayOptions({
  isExample,
  otherOptions,
  kcalOn,
  onKcalChange,
}: {
  isExample: boolean;
  otherOptions: () => void;
  kcalOn: boolean;
  onKcalChange: (next: boolean) => void;
}) {
  const t = useTranslations("today");
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const close = () => {
    setOpen(false);
    setConfirming(false);
  };
  const replace = () => {
    otherOptions();
    close();
  };
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={t("options")}
        className="-mr-2.5 grid size-11 place-items-center rounded-full transition-colors duration-200 hover:bg-hero-track focus-visible:outline-on-hero"
      >
        <Ellipsis aria-hidden className="size-6" />
      </button>
      <BottomSheet
        open={open}
        onOpenChange={(next) => (next ? setOpen(true) : close())}
        title={t("options")}
        showTitle
        closeLabel={tCommon("close")}
      >
        <ul className="divide-y divide-border overflow-y-auto px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <li>
            <label className={`${ROW} cursor-pointer`}>
              {t("kcalToggle")}
              <Switch checked={kcalOn} onCheckedChange={onKcalChange} />
            </label>
          </li>
          <li>
            <Link href="/conta/preferencias" className={ROW}>
              {t("editGoal")}
              <ChevronRight aria-hidden className="size-5 text-muted" />
            </Link>
          </li>
          <li>
            {confirming ? (
              <div className="flex flex-col gap-3 py-4">
                <p className="font-semibold">{t("resetConfirm")}</p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={replace}>
                    {t("resetYes")}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                    {tCommon("cancel")}
                  </Button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className={ROW}
                onClick={() => (isExample ? replace() : setConfirming(true))}
              >
                {t("resetExample")}
              </button>
            )}
          </li>
        </ul>
      </BottomSheet>
    </>
  );
}
