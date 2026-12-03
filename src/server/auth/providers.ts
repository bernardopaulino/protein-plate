import "server-only";
import type { SocialProvider } from "@/lib/auth-providers";
import { getEnv } from "../env";

/** Providers configured in this environment (Apple does not work on localhost). */
export function availableProviders(): SocialProvider[] {
  const env = getEnv();
  const providers: SocialProvider[] = [];
  if (env.APPLE_CLIENT_ID && env.APPLE_PRIVATE_KEY) providers.push("apple");
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) providers.push("google");
  return providers;
}
