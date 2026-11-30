"use client";

import { useId, type ReactNode } from "react";
import { type Draft } from "../draft";

/** O que os passos do formulário partilham: as props, o cabeçalho, as secções e o campo numérico. */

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

export const input =
  "h-14 w-full rounded-card border-2 border-border bg-surface px-4 text-2xl font-bold tabular outline-none transition-colors focus:border-primary";
