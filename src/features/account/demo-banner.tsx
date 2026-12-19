"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { endDemoAction } from "@/server/actions/demo";

/** On the app pages of the demo account: what this is, and the way to a real account. */
export function DemoBanner() {
  const t = useTranslations("demo");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const createAccount = () =>
    startTransition(async () => {
      await endDemoAction().catch(() => null);
      router.push("/entrar");
    });
  return (
    <aside
      aria-label={t("bannerLabel")}
      className="mb-6 flex flex-col gap-3 rounded-card border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm">
        <strong className="font-semibold">{t("bannerTitle")}</strong> {t("bannerBody")}
      </p>
      <Button type="button" size="sm" onClick={createAccount} disabled={pending}>
        {t("createAccount")}
      </Button>
    </aside>
  );
}
