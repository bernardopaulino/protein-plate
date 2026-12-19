"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, getPathname } from "@/i18n/navigation";
import type { SocialProvider } from "@/lib/auth-providers";
import { acceptTermsAction } from "@/server/actions/account";
import { DemoButton } from "./demo-button";
import { ProviderButtons } from "./provider-buttons";

const BENEFITS = ["goal", "day", "recipes"] as const;

/**
 * "Entrar": a single door for new and existing accounts. Continuing means accepting the terms (a
 * short-lived cookie Better Auth requires to create the account). The title and text show at once
 * (they are the LCP); the rest comes in with CSS animations, without the motion library.
 */
export function SignIn({
  providers,
  next,
  failed,
  demo,
}: {
  providers: SocialProvider[];
  next: string;
  failed: boolean;
  /** "Ver a app sem conta" (the shared demo account), when the environment has it on. */
  demo: boolean;
}) {
  const t = useTranslations("signIn");
  const locale = useLocale();
  // Better Auth returns to an absolute path, with the locale (English lives under /en)
  const callbackURL = `${getPathname({ href: "/conta/bem-vindo", locale })}?next=${encodeURIComponent(next)}`;

  return (
    <div className="mx-auto grid max-w-5xl items-start gap-10 pb-10 md:grid-cols-2 md:pt-10 lg:gap-16">
      <div>
        <h1 className="text-[2.25rem] leading-tight font-semibold tracking-[-0.03em] sm:text-[3rem]">
          {t("title")}
        </h1>
        <p className="mt-3 text-lg text-muted">{t("lead")}</p>
        <ul className="mt-8 flex flex-col">
          {BENEFITS.map((key, i) => (
            <li
              key={key}
              style={{ animationDelay: `${120 + i * 90}ms` }}
              className="flex animate-in items-center gap-4 border-t border-border py-4 text-base font-medium duration-300 ease-out fade-in-0 fill-mode-both slide-in-from-left-3 last:border-b"
            >
              <span
                aria-hidden
                className="grid size-8 shrink-0 place-items-center rounded-control bg-primary-soft text-sm text-primary tabular"
              >
                {i + 1}
              </span>
              {t(`benefits.${key}`)}
            </li>
          ))}
        </ul>
      </div>
      <div className="w-full animate-in rounded-card border border-border bg-surface p-6 delay-100 duration-500 ease-out fade-in-0 fill-mode-both md:mt-2">
        {failed ? (
          <p role="alert" className="mb-4 rounded-card bg-primary-soft p-3 text-sm font-semibold">
            {t("error")}
          </p>
        ) : null}
        <ProviderButtons
          providers={providers}
          signUp
          callbackURL={callbackURL}
          beforeRedirect={async () => (await acceptTermsAction({ accepted: true })).ok}
        />
        <p className="mt-5 text-sm text-muted">
          {t.rich("legal", {
            terms: (chunks) => (
              <Link href="/termos" className="underline underline-offset-4">
                {chunks}
              </Link>
            ),
            privacy: (chunks) => (
              <Link href="/privacidade" className="underline underline-offset-4">
                {chunks}
              </Link>
            ),
          })}
        </p>
        {demo ? (
          <div className="mt-5 border-t border-border pt-5">
            <DemoButton />
          </div>
        ) : null}
      </div>
    </div>
  );
}
