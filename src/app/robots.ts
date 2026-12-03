import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Pages behind sign-in or with no search value, in both languages. */
const PRIVATE = ["/conta", "/o-meu-dia", "/comecar", "/receitas/nova", "/receitas/dia", "/dev"];

/**
 * Production robots.txt (staging answers "Disallow: /" in the Worker, worker/index.ts). Generated
 * recipes are not listed here: they open and can be shared, and the page's noindex keeps them out
 * of the index.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", ...PRIVATE, ...PRIVATE.map((path) => `/en${path}`)],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
