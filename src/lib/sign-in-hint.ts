/**
 * Whether the app was last open in this browser with a session. The public pages are static and the
 * session cookie is HTTP only, so this is how they choose between the tabs and "Entrar" without
 * asking the server on every visit. Only a hint for which links to show: what a person can see or
 * do is always decided by the session, on the server.
 */
export const SIGN_IN_HINT_KEY = "protein-plate:signed-in";

export function readSignInHint(): boolean {
  try {
    return window.localStorage.getItem(SIGN_IN_HINT_KEY) === "1";
  } catch {
    // storage blocked: the public pages show "Entrar", which goes on to the app with a session
    return false;
  }
}

export function writeSignInHint(signedIn: boolean): void {
  try {
    if (signedIn) window.localStorage.setItem(SIGN_IN_HINT_KEY, "1");
    else window.localStorage.removeItem(SIGN_IN_HINT_KEY);
  } catch {
    // storage blocked: nothing to remember
  }
}

/** Calls back when another tab signs in or out. */
export function subscribeSignInHint(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}
