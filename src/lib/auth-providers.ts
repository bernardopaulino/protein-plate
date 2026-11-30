/**
 * Os providers de login (só Google e Apple). Fica fora do auth-client ("use client") para o
 * servidor poder usar os tipos sem importar um módulo do browser.
 */
export type SocialProvider = "google" | "apple";

export const PROVIDER_NAMES: Record<SocialProvider, string> = {
  google: "Google",
  apple: "Apple",
};
