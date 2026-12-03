"use client";

import { Shuffle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * "Outras opções" on the example day; on the person's own day, "Recomeçar com um exemplo" asks
 * for confirmation.
 */
export function ResetActions({
  isExample,
  otherOptions,
}: {
  isExample: boolean;
  otherOptions: () => void;
}) {
  const t = useTranslations("today");
  const tCommon = useTranslations("common");
  const [confirmReset, setConfirmReset] = useState(false);
  return (
    <div className="order-4 flex flex-wrap items-center gap-3">
      {isExample ? (
        <Button variant="secondary" onClick={otherOptions}>
          <Shuffle aria-hidden />
          {t("otherOptions")}
        </Button>
      ) : confirmReset ? (
        <div className="flex flex-wrap items-center gap-2 rounded-card border border-border bg-surface p-3">
          <span className="font-semibold">{t("resetConfirm")}</span>
          <Button
            size="sm"
            onClick={() => {
              otherOptions();
              setConfirmReset(false);
            }}
          >
            {t("resetYes")}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirmReset(false)}>
            {tCommon("cancel")}
          </Button>
        </div>
      ) : (
        <Button
          variant="ghost"
          onClick={() => setConfirmReset(true)}
          className="h-auto min-h-11 max-w-full py-2 text-left whitespace-normal"
        >
          <Shuffle aria-hidden />
          {t("resetExample")}
        </Button>
      )}
    </div>
  );
}
