/** Back office Worker bindings (admin/wrangler.jsonc). */
export type AdminBindings = {
  DB: D1Database;
  /** Cloudflare Zero Trust team name: the token comes from https://<team>.cloudflareaccess.com. */
  ACCESS_TEAM_DOMAIN: string;
  /** The Access application's "Application Audience (AUD) Tag" (64 hex characters). */
  ACCESS_AUD: string;
  /** Allowed emails, comma-separated: a second barrier on top of the Access policy. */
  ADMIN_EMAILS: string;
  /** Local config only: signs in without Access, and only on requests to localhost. */
  ADMIN_DEV_BYPASS?: string;
  /** The app URL, for links to public recipes (/receitas/<id>). */
  APP_URL?: string;
};

export type AdminEnv = {
  Bindings: AdminBindings;
  Variables: {
    /** Who signed in (the email from the Access token, or "local" in development). */
    adminEmail: string;
  };
};

/** A page data source: read, or failed (and the rest of the page still renders). */
export type Loaded<T> = { ok: true; value: T } | { ok: false };
