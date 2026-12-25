"use client";

import { ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";
import { HeroBar, ScreenHero } from "@/components/layout/screen-hero";
import { ProteinNumber } from "@/components/protein/protein-number";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { HTML_LANG, type Locale } from "@/i18n/routing";
import { authClient } from "@/lib/auth-client";
import type { SocialProvider } from "@/lib/auth-providers";
import { cn } from "@/lib/cn";
import { clearLegacyStorage } from "@/lib/legacy-storage";
import { writeSignInHint } from "@/lib/sign-in-hint";
import { exportDataAction } from "@/server/actions/account";

/** Almost nobody opens it: its code only loads when asked for. */
const DeleteAccountDialog = dynamic(() =>
  import("./delete-account-dialog").then((module) => module.DeleteAccountDialog),
);

/** Deleting the account requires a session younger than this (matches Better Auth's freshAge). */
const FRESH_MS = 5 * 60 * 1000;

const ROW =
  "group flex min-h-14 w-full items-center gap-4 py-3 text-left font-semibold disabled:opacity-50";

/** What a row that opens another page shows: its name, a detail and the arrow. */
function RowContent({ detail, children }: { detail?: ReactNode; children: ReactNode }) {
  return (
    <>
      <span className="flex-1">{children}</span>
      {detail ? <span className="font-normal text-muted">{detail}</span> : null}
      <ChevronRight
        aria-hidden
        className="size-5 shrink-0 text-muted transition-transform duration-200 ease-out group-hover:translate-x-0.5"
      />
    </>
  );
}

/**
 * "Perfil": the daily goal in one number and, below, one line per thing to do. It is also where the
 * language and the legal pages live, since the app screens have no site footer.
 */
export function AccountView({
  name,
  sessionCreatedAt,
  providers,
  deleteRequested,
  goal,
  demo = false,
  notice,
}: {
  name: string;
  sessionCreatedAt: number;
  providers: SocialProvider[];
  deleteRequested: boolean;
  goal: { grams: number; meals: number };
  /** The shared demo account: it can't be deleted (the cron resets it instead). */
  demo?: boolean;
  /** Shown below the goal (the demo account's banner). */
  notice?: ReactNode;
}) {
  const t = useTranslations("account");
  const tn = useTranslations("nav");
  const tc = useTranslations("common");
  const tf = useTranslations("footer");
  const tl = useTranslations("lang");
  const tp = useTranslations("preferences");
  const locale = useLocale();
  const other: Locale = locale === "pt" ? "en" : "pt";
  const pathname = usePathname();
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

  /** Signs out or deletes the account; both end on the home page, with nothing left behind. */
  const leave = async (action: () => Promise<{ error: unknown }>) => {
    setBusy(true);
    setError(false);
    const { error: failed } = await action();
    if (failed) {
      setBusy(false);
      setError(true);
      return;
    }
    clearLegacyStorage();
    writeSignInHint(false);
    router.push("/");
    router.refresh();
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 pb-12">
      <ScreenHero>
        <HeroBar back={{ href: "/refeicoes", label: tn("meals") }} />
        <h1 className="text-lg font-semibold">
          {name ? t("hello", { name: name.split(" ")[0] ?? name }) : t("helloAnon")}
        </h1>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-3">
          <ProteinNumber
            value={goal.grams}
            className="text-[5.5rem] leading-none font-semibold tracking-[-0.05em]"
            unitClassName="ml-1.5 text-[0.36em] tracking-normal text-hero-muted"
          />
          <span className="text-lg text-hero-muted">{t("goalValue", { count: goal.meals })}</span>
        </p>
      </ScreenHero>
      {notice}

      <ul className="divide-y divide-border border-b border-border">
        <li>
          <Link href="/conta/preferencias" className={ROW}>
            <RowContent>{tp("title")}</RowContent>
          </Link>
        </li>
        <li>
          <Link href="/alimentos" className={ROW}>
            <RowContent>{t("allFoods")}</RowContent>
          </Link>
        </li>
        <li>
          <Link href={pathname} locale={other} hrefLang={HTML_LANG[other]} className={ROW}>
            <RowContent detail={<span lang={HTML_LANG[other]}>{tl("switch")}</span>}>
              {t("language")}
            </RowContent>
          </Link>
        </li>
        <li>
          <button type="button" onClick={exportData} disabled={busy} className={ROW}>
            {t("export")}
          </button>
        </li>
        <li>
          <Link href="/privacidade" className={ROW}>
            <RowContent>{tf("privacy")}</RowContent>
          </Link>
        </li>
        <li>
          <Link href="/termos" className={ROW}>
            <RowContent>{tf("terms")}</RowContent>
          </Link>
        </li>
        <li>
          <button
            type="button"
            onClick={() => void leave(() => authClient.signOut())}
            disabled={busy}
            className={ROW}
          >
            {t("signOut")}
          </button>
        </li>
        {demo ? null : (
          <li>
            <button
              type="button"
              onClick={() => {
                setDialogUsed(true);
                setDeleting(true);
              }}
              className={cn(ROW, "text-muted")}
            >
              {t("delete.title")}
            </button>
          </li>
        )}
      </ul>

      {dialogUsed && !demo ? (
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
          onConfirm={() => void leave(() => authClient.deleteUser())}
        />
      ) : null}

      {error && !deleting ? (
        <p role="alert" className="font-semibold">
          {tc("technicalError")}
        </p>
      ) : null}
    </div>
  );
}
