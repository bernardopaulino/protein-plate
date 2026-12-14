"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Drawer } from "vaul";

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
  const tCommon = useTranslations("common");
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Drawer.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[88dvh] max-w-2xl flex-col rounded-t-[1.75rem] border border-border bg-surface outline-none"
        >
          <div aria-hidden className="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-track" />
          <Drawer.Title className="sr-only">{title}</Drawer.Title>
          <Drawer.Close
            aria-label={tCommon("close")}
            className="absolute top-3 right-3 grid size-11 place-items-center rounded-full hover:bg-primary-soft"
          >
            <X aria-hidden className="size-5" />
          </Drawer.Close>
          <div className="overflow-y-auto px-4 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            {children}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
