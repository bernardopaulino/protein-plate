import type { RecipeDayJob } from "@/domain/contracts/recipe-response";
import { getSession } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { loadDayJob } from "@/server/recipes/day-jobs";

export const dynamic = "force-dynamic";

function json(body: RecipeDayJob, status: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** GET /api/v1/recipes/day/<jobId>: how a full-day job is going (only its owner can see it). */
export async function GET(_request: Request, { params }: { params: Promise<{ jobId: string }> }) {
  const session = await getSession();
  if (!session) return json({ ok: false, code: "unauthorized" }, 401);
  const job = await loadDayJob(getDb(), session.user.id, (await params).jobId);
  // Someone else's job and a missing one look the same
  if (!job) return json({ ok: false, code: "not_found" }, 404);
  return json({ ok: true, ...job }, 200);
}
