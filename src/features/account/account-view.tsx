"use client";

import { ChevronRight, Download, LogOut, SlidersHorizontal, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatProtein } from "@/domain/protein";
import { Link, useRouter } from "@/i18n/navigation";
import { HTML_LANG } from "@/i18n/routing";
import { authClient } from "@/lib/auth-client";
import type { SocialProvider } from "@/lib/auth-providers";
import { clearLegacyStorage } from "@/lib/legacy-storage";
import { exportDataAction } from "@/server/actions/account";

/** Almost nobody opens it: its code only loads when asked for. */
const DeleteAccountDialog = dynamic(() =>
  import("./delete-account-dialog").then((module) => module.DeleteAccountDialog),
);

/** Deleting the account requires a session younger than this (matches Better Auth's freshAge). */
const FRESH_MS = 5 * 60 * 1000;

/** Account: goal and preferences, export, sign out and delete account. */
export function AccountView({
  name,
  sessionCreatedAt,
  providers,
  deleteRequested,
  goal,
  demo = false,
}: {
  name: string;
  sessionCreatedAt: number;
  providers: SocialProvider[];
  deleteRequested: boolean;
  goal: { grams: number; meals: number };
  /** The shared demo account: it can't be deleted (the cron resets it instead). */
  demo?: boolean;
}) {
  const t = useTranslations("account");
  const tc = useTranslations("common");
  const locale = useLocale();
  const lang = HTML_LANG[locale];
  const router = useRouter();
  const [deleting, setDeleting] = useState(deleteRequested);
  // Stays mounted after the first time, so closing can animate
  const [dialogUsed, setDialogUsed] = useState(deleteRequested);
  const [provider, setProvider] = useState<SocialProvider | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!deleting) return;
    authClient
      .listAccounts()
      .then(({ data }) => {
        const id = data?.find(
          (a) => a.providerId === "apple" || a.providerId === "google",
        )?.providerId;
        if (id === "apple" || id === "google") setProvider(id);
      })
      .catch(() => {});
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, [deleting]);

  const fresh = now - sessionCreatedAt < FRESH_MS;

  const exportData = async () => {
    setBusy(true);
    setError(false);
    const result = await exportDataAction().catch(() => null);
    setBusy(false);
    if (!result?.ok) return setError(true);
    const blob = new Blob([JSON.stringify(result.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "protein-plate-dados.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const signOut = async () => {
    setBusy(true);
    setError(false);
    const { error: failed } = await authClient.signOut();
    if (failed) {
      setBusy(false);
      setError(true);
      return;
    }
    clearLegacyStorage();
    router.push("/");
    router.refresh();
  };

  const deleteAccount = async () => {
    setBusy(true);
    setError(false);
    const { error: failed } = await authClient.deleteUser();
    if (failed) {
      setBusy(false);
      setError(true);
      return;
    }
    clearLegacyStorage();
    router.push("/");
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-semibold lg:text-3xl">
        {name ? t("hello", { name: name.split(" ")[0] ?? name }) : t("helloAnon")}
      </h1>

      <div className="flex max-w-3xl flex-col border-t-2 border-text">
        <Link
          href="/conta/preferencias"
          className="group flex items-center gap-4 border-b border-border py-5 transition-colors"
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
            <SlidersHorizontal aria-hidden className="size-6" />
          </span>
          <span className="flex-1">
            <span className="block font-display text-xl font-bold transition-colors group-hover:text-primary">
              {t("preferences")}
            </span>
            <span className="block text-muted">
              {t("goalValue", { grams: formatProtein(goal.grams, lang), count: goal.meals })}
            </span>
            <span className="block text-sm text-muted">{t("preferencesHint")}</span>
          </span>
          <ChevronRight
            aria-hidden
            className="size-5 text-muted transition-transform group-hover:translate-x-0.5"
          />
        </Link>

        <section className="border-b border-border py-5">
          <h2 className="text-xl font-bold">{t("export")}</h2>
          <p className="mt-1 text-muted">{t("exportHint")}</p>
          <Button variant="secondary" className="mt-3" onClick={exportData} disabled={busy}>
            <Download aria-hidden />
            {t("export")}
          </Button>
        </section>

        {demo ? null : (
          <section className="border-b border-border py-5">
            <h2 className="text-xl font-bold">{t("delete.title")}</h2>
            <p className="mt-1 text-muted">{t("delete.body")}</p>
            <Button
              variant="secondary"
              className="mt-3"
              onClick={() => {
                setDialogUsed(true);
                setDeleting(true);
              }}
            >
              <Trash2 aria-hidden />
              {t("delete.title")}
            </Button>
            {dialogUsed ? (
              <DeleteAccountDialog
                open={deleting}
                onOpenChange={(next) => {
                  setDeleting(next);
                  setError(false);
                }}
                fresh={fresh}
                provider={provider}
                providers={providers}
                busy={busy}
                error={error}
                onConfirm={deleteAccount}
              />
            ) : null}
          </section>
        )}
      </div>

      <div>
        <Button variant="ghost" onClick={signOut} disabled={busy}>
          <LogOut aria-hidden />
          {t("signOut")}
        </Button>
      </div>

      {error && !deleting ? (
        <p role="alert" className="font-semibold">
          {tc("technicalError")}
        </p>
      ) : null}
    </div>
  );
}
