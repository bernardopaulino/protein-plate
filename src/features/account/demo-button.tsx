"use client";

import { Eye } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { startDemoAction } from "@/server/actions/demo";

/** "Ver a app sem conta": signs into the shared demo account and opens the meals. */
export function DemoButton() {
  const t = useTranslations("demo");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  const start = () =>
    startTransition(async () => {
      setFailed(false);
      const result = await startDemoAction().catch(() => null);
      if (result?.ok) router.push("/refeicoes");
      else setFailed(true);
    });

  return (
    <div>
      <Button
        type="button"
        variant="secondary"
        size="lg"
        className="w-full"
        onClick={start}
        disabled={pending}
        aria-describedby="demo-hint"
      >
        <Eye aria-hidden />
        {pending ? t("starting") : t("start")}
      </Button>
      <p id="demo-hint" className="mt-2 text-sm text-muted">
        {t("hint")}
      </p>
      {failed ? (
        <p role="alert" className="mt-2 text-sm font-semibold">
          {t("error")}
        </p>
      ) : null}
    </div>
  );
}
