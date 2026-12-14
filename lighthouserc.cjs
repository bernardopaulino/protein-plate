// Lighthouse CI: at least 90 in all four categories on mobile.
// By default it runs against the local Worker (indicative only: `wrangler dev` does not compress
// responses and the catalog HTML weighs ~220 KB instead of ~20 KB); the score that counts comes
// from the Lighthouse workflow (.github/workflows/lighthouse.yml):
// LHCI_BASE_URL=https://staging.protein-plate.app (or production) and LHCI_RUNS=5 (median of 5
// runs).
// Public pages only: since login became mandatory, the app pages redirect to /entrar.
const base = (process.env.LHCI_BASE_URL || "http://localhost:8787").replace(/\/$/, "");
const runs = Number(process.env.LHCI_RUNS || 1);
// Outside production (local and staging) the Worker serves noindex and a closed robots.txt
// (worker/index.ts), which would lower the SEO score. There the SEO audits count one by one,
// except the indexing ones; in production, the whole category counts.
const production = base === "https://protein-plate.app";
// On the local Worker performance is only a warning: without compression, the simulation scores
// below the real thing.
const local = /^http:\/\/(localhost|127\.0\.0\.1)/.test(base);
const SEO_AUDITS = [
  "document-title",
  "meta-description",
  "http-status-code",
  "link-text",
  "crawlable-anchors",
  "image-alt",
  "hreflang",
  "canonical",
];

module.exports = {
  ci: {
    collect: {
      url: ["/", "/en", "/entrar", "/alimentos", "/alimentos/skyr-natural"].map(
        (path) => base + path,
      ),
      numberOfRuns: runs,
      // By default Lighthouse emulates a phone (Moto G Power, slow network)
      settings: { chromeFlags: "--headless=new --no-sandbox" },
    },
    assert: {
      // With several runs, the median counts (with assertMatrix, the option goes in each entry)
      assertMatrix: [
        {
          matchingUrlPattern: ".*",
          aggregationMethod: "median-run",
          assertions: {
            "categories:performance": [local ? "warn" : "error", { minScore: 0.9 }],
            "categories:accessibility": ["error", { minScore: 0.9 }],
            "categories:best-practices": ["error", { minScore: 0.9 }],
          },
        },
        // SEO only counts on indexable pages (/entrar and the user's day have noindex)
        {
          matchingUrlPattern: "^(?!.*(o-meu-dia|entrar)).*$",
          aggregationMethod: "median-run",
          assertions: production
            ? { "categories:seo": ["error", { minScore: 0.9 }] }
            : Object.fromEntries(SEO_AUDITS.map((audit) => [audit, ["error", { minScore: 1 }]])),
        },
      ],
    },
    upload: { target: "filesystem", outputDir: ".lighthouseci" },
  },
};
