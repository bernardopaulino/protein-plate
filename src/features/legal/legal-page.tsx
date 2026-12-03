import { getTranslations } from "next-intl/server";

/**
 * Each page's sections, in order, as full message keys (so every `t()` key is checked). Keys rather
 * than a list in the messages: messages are precompiled at build time and can only be strings.
 */
const SECTIONS = {
  privacy: [
    "privacy.who",
    "privacy.account",
    "privacy.plan",
    "privacy.health",
    "privacy.ai",
    "privacy.limits",
    "privacy.storage",
    "privacy.rights",
    "privacy.age",
  ],
  terms: [
    "terms.what",
    "terms.general",
    "terms.numbers",
    "terms.ai",
    "terms.fairUse",
    "terms.account",
  ],
} as const;

/** Página legal (privacidade ou termos) a partir das mensagens. */
export async function LegalPage({ kind }: { kind: "privacy" | "terms" }) {
  const t = await getTranslations("legal");
  return (
    <article className="mx-auto max-w-2xl pb-8">
      <h1 className="text-2xl font-extrabold">
        {t(kind === "privacy" ? "privacyTitle" : "termsTitle")}
      </h1>
      <p className="mt-2 text-sm text-muted">{t("updated", { date: t("date") })}</p>
      <div className="mt-6 flex flex-col gap-6">
        {SECTIONS[kind].map((key) => (
          <section key={key}>
            <h2 className="text-lg font-bold">{t(`${key}.title`)}</h2>
            <p className="mt-1 text-muted">{t(`${key}.body`)}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
