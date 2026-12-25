import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PreferencesView } from "@/features/onboarding/preferences-view";
import type { Locale } from "@/i18n/routing";
import { requireProfile } from "@/server/auth/guard";
import { toClientProfile } from "@/server/services/profile";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "preferences" });
  return { title: t("title"), robots: { index: false } };
}

/** "As minhas preferências": what is saved, one line at a time. */
export default async function PreferencesPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { profile } = await requireProfile(locale, "/conta/preferencias");
  return <PreferencesView profile={toClientProfile(profile)} />;
}
