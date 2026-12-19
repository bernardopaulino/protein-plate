import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AccountView } from "@/features/account/account-view";
import { isDemoUser } from "@/domain/demo";
import { DemoBanner } from "@/features/account/demo-banner";
import type { Locale } from "@/i18n/routing";
import { requireProfile } from "@/server/auth/guard";
import { availableProviders } from "@/server/auth/providers";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "account" });
  return { title: t("title"), robots: { index: false } };
}

export default async function AccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const query = await searchParams;
  const { session, profile } = await requireProfile(locale, "/conta");
  const demo = isDemoUser(session.user.id);
  return (
    <div className="pb-8">
      {demo ? <DemoBanner /> : null}
      <AccountView
        name={session.user.name}
        sessionCreatedAt={session.createdAt}
        providers={availableProviders()}
        deleteRequested={query.apagar === "1"}
        goal={{ grams: profile.dailyTargetG, meals: profile.meals.length }}
        demo={demo}
      />
    </div>
  );
}
