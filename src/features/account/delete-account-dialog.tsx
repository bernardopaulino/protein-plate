"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";
import { getPathname } from "@/i18n/navigation";
import { PROVIDER_NAMES, type SocialProvider } from "@/lib/auth-providers";
import { ProviderButtons } from "./provider-buttons";

/**
 * Confirms deleting the account. Without a recent sign-in it asks for one first, and that brings
 * the person back to this dialog (`?apagar=1`). Only its buttons or Escape close it.
 */
export function DeleteAccountDialog({
  open,
  onOpenChange,
  fresh,
  provider,
  providers,
  busy,
  error,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The session is recent enough to delete right away. */
  fresh: boolean;
  /** The account's provider, once known. */
  provider: SocialProvider | null;
  providers: SocialProvider[];
  busy: boolean;
  error: boolean;
  onConfirm: () => void;
}) {
  const t = useTranslations("account.delete");
  const tc = useTranslations("common");
  const locale = useLocale();
  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity duration-200 ease-out data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <AlertDialog.Viewport className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4">
          <AlertDialog.Popup className="w-full max-w-lg rounded-card border border-border bg-surface p-5 transition-[opacity,scale] duration-200 ease-out outline-none data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0 sm:p-6">
            <AlertDialog.Title className="text-xl font-bold">{t("title")}</AlertDialog.Title>
            <AlertDialog.Description className="mt-2 text-muted">
              {t("body")}
            </AlertDialog.Description>
            {fresh ? null : (
              <div className="mt-4 flex flex-col gap-3">
                <p>
                  {t("reauth", {
                    provider: provider ? PROVIDER_NAMES[provider] : "Google / Apple",
                  })}
                </p>
                <ProviderButtons
                  providers={provider ? [provider] : providers}
                  callbackURL={`${getPathname({ href: "/conta", locale })}?apagar=1`}
                  labelKey="delete.reauthButton"
                />
              </div>
            )}
            {error ? (
              <p role="alert" className="mt-4 font-semibold">
                {tc("technicalError")}
              </p>
            ) : null}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
              <AlertDialog.Close
                disabled={busy}
                className={buttonVariants({ variant: "secondary" })}
              >
                {tc("cancel")}
              </AlertDialog.Close>
              {fresh ? (
                <Button
                  variant="danger"
                  className="whitespace-normal"
                  onClick={onConfirm}
                  disabled={busy}
                >
                  <Trash2 aria-hidden />
                  {t("confirm")}
                </Button>
              ) : null}
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Viewport>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
