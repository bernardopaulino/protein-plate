"use client";

import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { errorDigest } from "@/lib/error-digest";

/**
 * Unexpected errors in any page (site or app). It renders inside the locale layout, so the header,
 * the navigation and the messages are still there. Server errors arrive without their message
 * (Next hides it in production); the digest matches the server logs.
 */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("error");
  const digest = errorDigest(error);
  return (
    <div role="alert" className="mx-auto max-w-lg py-16 text-center">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <p className="mt-3 text-muted">{t("body")}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button onClick={() => retry()}>{t("retry")}</Button>
        <Link className={buttonVariants({ variant: "secondary" })} href="/">
          {t("home")}
        </Link>
      </div>
      {digest ? (
        <p className="mt-6 text-xs text-muted tabular">{t("reference", { digest })}</p>
      ) : null}
    </div>
  );
}
