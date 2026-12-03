/**
 * Security headers for every response. The CSP only opens the app's own domain and the login
 * providers. HSTS is added by the Worker, only over HTTPS (worker/index.ts), so the preview on
 * http://localhost keeps working.
 */
export function securityHeaders(isDev = process.env.NODE_ENV === "development") {
  const csp = [
    "default-src 'self'",
    // Next injects inline hydration scripts; in development it needs eval (React Refresh)
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${isDev ? " ws:" : ""}`,
    "frame-src 'none'",
    "form-action 'self' https://accounts.google.com https://appleid.apple.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
  ].join("; ");

  return [
    { key: "Content-Security-Policy", value: csp },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  ];
}
