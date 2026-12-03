"use client";

import { createAuthClient } from "better-auth/react";

/** Better Auth client (same origin; only allowlisted endpoints respond). */
export const authClient = createAuthClient();
