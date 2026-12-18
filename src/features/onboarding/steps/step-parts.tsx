"use client";

import { useId, type ReactNode } from "react";
import { type Draft } from "../draft";

/** What the form steps share: the props, the header, the sections and the number field. */

export interface StepProps {
  draft: Draft;
  update: (patch: Partial<Draft>) => void;
}

export function StepHeader({ title, lead }: { title: string; lead: string }) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-extrabold sm:text-[2.5rem] sm:leading-tight">{title}</h1>
      <p className="mt-2 text-muted">{lead}</p>
    </header>
  );
}

export function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="mt-7 first:mt-0">
      <h2 id={id} className="font-display text-lg font-bold">
        {title}
      </h2>
      {hint ? <p className="text-sm text-muted">{hint}</p> : null}
      <div className="mt-3">{children}</div>
    </section>
  );
}

/**
 * Explicit consent to keep health data (the weight, the allergies), next to the field it is about.
 * One choice for both: the same checkbox shows in the goal step and in the restrictions step.
 */
export function HealthConsent({
  checked,
  onChange,
  label,
  note,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  note: string;
}) {
  const id = useId();
  const noteId = useId();
  return (
    <div className="mt-3 rounded-card border border-border bg-surface p-4">
      <label htmlFor={id} className="flex min-h-11 items-start gap-3">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-describedby={noteId}
          className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]"
        />
        <span className="font-semibold">{label}</span>
      </label>
      <p id={noteId} className="mt-1 pl-8 text-sm text-muted">
        {note}
      </p>
    </div>
  );
}

export const input =
  "h-14 w-full rounded-card border-2 border-border bg-surface px-4 text-2xl font-bold tabular outline-none transition-colors focus:border-primary";
