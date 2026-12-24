import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * "Calorias" on public pages (food detail and recipe): closed until the person opens it. Native
 * <details>, no JavaScript, so the pages stay static and publicly cacheable (the account preference
 * only applies to "Hoje" and the recipes day).
 */
export function KcalDetails({
  title,
  note,
  children,
  className,
}: {
  title: string;
  /** "Valores aproximados…" */
  note: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <details className={cn("group border-b border-border", className)}>
      <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 py-2 font-semibold [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown
          aria-hidden
          className="size-5 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180"
        />
      </summary>
      <div className="pb-4">
        {children}
        <p className="mt-2 text-sm text-muted">{note}</p>
      </div>
    </details>
  );
}
