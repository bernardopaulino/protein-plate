"use client";

import { Drawer } from "@base-ui/react/drawer";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Bottom sheet (Base UI Drawer): the veil, the panel with its handle, the close button and the
 * swipe down to dismiss. `title` names the dialog; with `showTitle` it is also the visible heading.
 * The content brings its own scroll area.
 */
export function BottomSheet({
  open,
  onOpenChange,
  title,
  showTitle = false,
  closeLabel,
  className,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  showTitle?: boolean;
  closeLabel: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Drawer.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Drawer.Portal>
        <Drawer.Backdrop className="fixed inset-0 z-50 bg-black opacity-[calc(0.4*(1-var(--drawer-swipe-progress,0)))] transition-opacity duration-300 ease-out data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0" />
        <Drawer.Viewport className="fixed inset-0 z-50 flex items-end justify-center">
          {/* ::after fills the gap below when the sheet is pulled up past its place */}
          <Drawer.Popup
            className={cn(
              "relative flex max-h-[88dvh] w-full max-w-2xl [transform:translateY(var(--drawer-swipe-movement-y,0px))] flex-col rounded-t-card border border-border bg-surface transition-transform duration-300 ease-out outline-none after:absolute after:inset-x-0 after:top-full after:h-24 after:bg-inherit data-ending-style:[transform:translateY(100%)] data-starting-style:[transform:translateY(100%)] data-swiping:duration-0 data-swiping:select-none",
              className,
            )}
          >
            <div aria-hidden className="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-track" />
            <Drawer.Title
              className={showTitle ? "py-3 pr-16 pl-4 font-display text-lg font-bold" : "sr-only"}
            >
              {title}
            </Drawer.Title>
            <Drawer.Close
              aria-label={closeLabel}
              className="absolute top-3 right-3 z-10 grid size-11 place-items-center rounded-full hover:bg-primary-soft"
            >
              <X aria-hidden className="size-5" />
            </Drawer.Close>
            {children}
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
