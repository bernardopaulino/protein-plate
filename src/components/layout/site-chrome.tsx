import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { FooterFrame, HeaderFrame, HiddenInFocusMode } from "./focus-mode";
import { LanguageSwitch } from "./language-switch";
import { Logo } from "./logo";
import { BottomNav, TopNav } from "./main-nav";
import { RememberSignIn } from "./signed-in";

export function SiteHeader() {
  const t = useTranslations("nav");
  return (
    <HeaderFrame>
      <div className="app-container flex h-16 items-center justify-between">
        <Link href="/" aria-label={t("home")} className="rounded-lg">
          <Logo />
        </Link>
        <div className="flex items-center sm:gap-2">
          <HiddenInFocusMode>
            <TopNav />
          </HiddenInFocusMode>
          <LanguageSwitch />
        </div>
      </div>
    </HeaderFrame>
  );
}

export function SiteFooter() {
  const t = useTranslations("footer");
  const tn = useTranslations("nav");
  const locale = useLocale();
  return (
    <FooterFrame>
      <footer className="app-container pt-12 pb-8 text-sm text-muted md:pt-16 md:pb-12">
        <div className="flex flex-col gap-6 border-t border-border pt-8 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-3">
            <Logo />
            <p className="font-display text-lg font-bold text-text">
              {t("tagline")}{" "}
              {locale === "pt" ? <span lang="en">Protein without the diet.</span> : null}
            </p>
            <p className="max-w-md">{t("source")}</p>
          </div>
          <ul className="flex gap-4">
            <li>
              <Link
                href="/alimentos"
                className="inline-flex min-h-11 items-center underline underline-offset-4 hover:no-underline"
              >
                {tn("foods")}
              </Link>
            </li>
            <li>
              <Link
                href="/privacidade"
                className="inline-flex min-h-11 items-center underline underline-offset-4 hover:no-underline"
              >
                {t("privacy")}
              </Link>
            </li>
            <li>
              <Link
                href="/termos"
                className="inline-flex min-h-11 items-center underline underline-offset-4 hover:no-underline"
              >
                {t("terms")}
              </Link>
            </li>
          </ul>
        </div>
      </footer>
    </FooterFrame>
  );
}

export { BottomNav, RememberSignIn };
