"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { BottomSheet } from "@/components/ui/bottom-sheet";

/**
 * The open meal on mobile and tablet: a bottom sheet with the same content as the desktop panel.
 * The dialog takes its name from the meal (the visible heading stays inside the content).
 */
export function MealSheet({
  open,
  onOpenChange,
  title,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
}) {
  const t = useTranslations("common");
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={title} closeLabel={t("close")}>
      <div className="overflow-y-auto overscroll-contain px-4 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        {children}
      </div>
    </BottomSheet>
  );
}
