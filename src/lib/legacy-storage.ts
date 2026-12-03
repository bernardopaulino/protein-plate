/**
 * Until November 2026 the day lived in a localStorage copy (with the weight). Now it lives only in
 * the account: this clears whatever was left in the browser, once per page.
 */
export const LEGACY_KEYS = ["protein-plate:guest"] as const;

export function clearLegacyStorage(): void {
  try {
    for (const key of LEGACY_KEYS) window.localStorage.removeItem(key);
  } catch {
    // storage blocked: nothing to clear
  }
}
