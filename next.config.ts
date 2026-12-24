import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import { securityHeaders } from "./src/lib/security-headers";

const withNextIntl = createNextIntlPlugin({
  requestConfig: "./src/i18n/request.ts",
  experimental: {
    // ICU messages compiled at build time: the browser no longer gets the parser (~10 KB gz/page)
    messages: { path: "./src/messages", format: "json", locales: "infer", precompile: true },
  },
});

/**
 * Portuguese without a prefix, without middleware: requests without a locale are rewritten to
 * /pt/... (the routes' [locale] segment) and /pt/... redirects to the unprefixed URL. English
 * lives at /en (v1.1). The Next 16 proxy runs on Node, which is still experimental on Workers.
 */
/**
 * App routes (without a locale prefix). Explicit list: OpenNext routing does not support
 * lookaheads in rewrites.
 */
const APP_ROUTES = [
  "entrar",
  "comecar",
  "alimentos",
  "o-meu-dia",
  "receitas",
  "conta",
  "privacidade",
  "termos",
  "dev",
] as const;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // No image optimization on the Worker (there is no images binding; the icons are SVG)
  images: { unoptimized: true },
  typedRoutes: false,
  async redirects() {
    return [
      { source: "/pt", destination: "/", permanent: true },
      { source: "/pt/:path*", destination: "/:path*", permanent: true },
      // Since login became mandatory, signing up and signing in are the same page
      { source: "/conta/criar", destination: "/entrar", permanent: true },
      // Generating a recipe and the whole day are on /receitas itself (the query comes along)
      ...["", "/en"].flatMap((prefix) => [
        {
          source: `${prefix}/receitas/nova`,
          destination: `${prefix}/receitas`,
          permanent: true,
        },
        {
          source: `${prefix}/receitas/dia`,
          destination: `${prefix}/receitas?refeicao=dia`,
          permanent: true,
        },
      ]),
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: "/pt" },
        ...APP_ROUTES.flatMap((route) => [
          { source: `/${route}`, destination: `/pt/${route}` },
          { source: `/${route}/:path*`, destination: `/pt/${route}/:path*` },
        ]),
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders() }];
  },
};

export default withNextIntl(nextConfig);

initOpenNextCloudflareForDev();
