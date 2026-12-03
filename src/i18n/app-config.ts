import type messages from "@/messages/pt.json";
import type { routing } from "./routing";

// Types next-intl with the app's locales and messages: `useLocale()` returns a `Locale` and every
// `t()` key is checked at compile time (pt.json is the reference; tests keep en.json in step).
declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: typeof messages;
  }
}
