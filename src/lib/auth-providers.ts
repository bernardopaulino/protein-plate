/**
 * The login providers (Google and Apple only). Kept out of auth-client ("use client") so the
 * server can use the types without importing a browser module.
 */
export type SocialProvider = "google" | "apple";

export const PROVIDER_NAMES: Record<SocialProvider, string> = {
  google: "Google",
  apple: "Apple",
};
