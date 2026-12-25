"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "@/i18n/navigation";
import { readSignInHint, subscribeSignInHint, writeSignInHint } from "@/lib/sign-in-hint";

/** Opens only without a session (with one, the server goes on to the app). */
const SIGN_IN = "/entrar";

/**
 * Open only with a session (without one, the server redirects to /entrar). A recipe isn't here: its
 * page is public.
 */
const NEEDS_SESSION = [
  "/o-meu-dia",
  "/receitas",
  "/receitas/dia/ver",
  "/conta",
  "/conta/preferencias",
  "/conta/bem-vindo",
  "/comecar",
];

/** What the page itself proves about the session; null on the public pages. */
function provenBy(pathname: string): boolean | null {
  if (NEEDS_SESSION.includes(pathname)) return true;
  return pathname === SIGN_IN ? false : null;
}

/**
 * Whether to show the app's tabs. The app screens know it from the server render; the public pages
 * start as a visitor's and read the hint once hydrated.
 */
export function useSignedIn(): boolean {
  const pathname = usePathname();
  const hint = useSyncExternalStore(subscribeSignInHint, readSignInHint, () => false);
  return provenBy(pathname) ?? hint;
}

/** Remembers what the last page proved, for the public pages. Renders nothing. */
export function RememberSignIn() {
  const pathname = usePathname();
  useEffect(() => {
    const signedIn = provenBy(pathname);
    if (signedIn !== null) writeSignInHint(signedIn);
  }, [pathname]);
  return null;
}
