"use client";

import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { errorDigest } from "@/lib/error-digest";
import "./globals.css";
import { bricolage, figtree } from "./fonts";

/**
 * Errors in the layouts themselves (the page error boundary sits below them). It replaces the whole
 * document, without the messages provider, so it speaks both languages, like the global 404.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = errorDigest(error);
  return (
    <html lang="pt-PT" className={`${bricolage.variable} ${figtree.variable}`}>
      <body className="grid min-h-dvh place-items-center p-6 text-center">
        <title>Algo correu mal · Protein Plate</title>
        <div role="alert">
          <Link href="/" className="mx-auto mb-8 inline-flex">
            <Logo />
          </Link>
          <h1 className="text-2xl font-bold">Algo correu mal</h1>
          <p className="mt-2 text-muted">Não é contigo, é connosco. Tenta outra vez.</p>
          <p lang="en" className="mt-4 text-muted">
            Something went wrong. It&apos;s not you, it&apos;s us. Try again.
          </p>
          <p className="mt-6">
            <button
              type="button"
              onClick={() => retry()}
              className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 font-semibold text-on-primary"
            >
              Tentar outra vez · <span lang="en">Try again</span>
            </button>
          </p>
          {digest ? <p className="mt-6 text-xs text-muted tabular">{digest}</p> : null}
        </div>
      </body>
    </html>
  );
}
