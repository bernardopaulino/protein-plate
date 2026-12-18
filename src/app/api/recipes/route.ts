/**
 * The unversioned path from before /api/v1 (pages still open during a deploy call it). The same
 * handler; new clients use /api/v1/recipes.
 */
export { POST } from "@/app/api/v1/recipes/route";

export const dynamic = "force-dynamic";
