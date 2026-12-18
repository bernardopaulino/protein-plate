"use client";

import { useEffect } from "react";
import { recipeDayJobSchema } from "@/domain/contracts/recipe-response";
import { useRouter } from "@/i18n/navigation";

const POLL_MS = 1500;

/**
 * Follows a full-day job while meals are still being generated: asks the job's state every 1.5 s
 * and, when one more meal has settled, re-renders the page on the server (which reads the new
 * recipes). Stops when the page has them all, on an error, or when the page goes away. The server
 * marks a meal that takes too long as failed, so this always ends.
 */
export function DayJobProgress({ jobId, settled }: { jobId: string; settled: number }) {
  const router = useRouter();
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      try {
        const response = await fetch(`/api/v1/recipes/day/${jobId}`, { cache: "no-store" });
        const body = recipeDayJobSchema.parse(await response.json());
        if (!alive || !body.ok) return;
        if (body.meals.filter((m) => m.status !== "pending").length !== settled) {
          // The new render brings a new `settled`, which starts this effect again
          router.refresh();
          return;
        }
      } catch {
        // A failed poll (offline, a deploy in between): try again on the next tick
      }
      if (alive) timer = setTimeout(tick, POLL_MS);
    };
    timer = setTimeout(tick, POLL_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [jobId, settled, router]);
  return null;
}
