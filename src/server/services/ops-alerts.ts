import { inArray } from "drizzle-orm";
import { opsAlerts, type OpsAlert } from "@/domain/ops-alerts";
import { isOpsMetric, opsDay, type OpsCounts } from "@/domain/ops-metrics";
import type { Db } from "../db/client-core";
import { opsCounters } from "../db/schema";
import { countOps } from "./ops-counters";

const DAY_MS = 86_400_000;

/** What reads the alert: a short line per alert (no personal data: only counter names). */
const ALERT_TEXT: Record<OpsAlert, string> = {
  server_errors: "Erros do servidor desde ontem (UTC). Os registos do Worker dizem onde.",
  recipes_failing: "Mais de 5% das receitas pedidas ao modelo falharam desde ontem.",
  recipes_slow: "Mais de 10% das receitas novas demoraram mais de 10 s desde ontem.",
  global_limit: "O limite diário de receitas (AI_DAILY_LIMIT) foi atingido desde ontem.",
};

/**
 * The alerts that are on (today and yesterday, UTC, like the backoffice) and haven't gone out
 * today yet: each one at most once a day, so an hourly cron doesn't repeat itself.
 */
export async function newOpsAlerts(db: Db, now = Date.now()): Promise<OpsAlert[]> {
  const today = opsDay(now);
  const days = [opsDay(now - DAY_MS), today];
  const rows = await db.select().from(opsCounters).where(inArray(opsCounters.day, days));
  const byDay = new Map<string, OpsCounts>(days.map((d) => [d, {}]));
  for (const row of rows) {
    const counts = byDay.get(row.day);
    if (counts && isOpsMetric(row.metric)) counts[row.metric] = row.count;
  }
  const sentToday = byDay.get(today) ?? {};
  return opsAlerts([...byDay.values()]).filter((alert) => !sentToday[`alerts.${alert}`]);
}

/** Marks the alerts as sent today (they count like any other counter). */
export async function markAlertsSent(db: Db, alerts: readonly OpsAlert[], now = Date.now()) {
  const counts: OpsCounts = {};
  for (const alert of alerts) counts[`alerts.${alert}`] = 1;
  await countOps(db, counts, now);
}

/** The alert email, raw (RFC 5322, plain text), for Cloudflare's send_email binding. */
export function alertEmail({
  from,
  to,
  alerts,
  appUrl,
  now = Date.now(),
}: {
  from: string;
  to: string;
  alerts: readonly OpsAlert[];
  appUrl: string;
  now?: number;
}): string {
  const body = [
    "O Protein Plate precisa de atenção:",
    "",
    ...alerts.map((a) => `- ${ALERT_TEXT[a]}`),
    "",
    `Backoffice: página Funcionamento. App: ${appUrl}`,
    "Cada alerta chega no máximo uma vez por dia.",
  ].join("\r\n");
  return [
    `From: Protein Plate <${from}>`,
    `To: ${to}`,
    `Subject: Protein Plate: ${alerts.length === 1 ? "1 alerta" : `${alerts.length} alertas`}`,
    `Date: ${new Date(now).toUTCString()}`,
    `Message-ID: <${crypto.randomUUID()}@${from.split("@")[1] ?? "protein-plate.app"}>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    body,
  ].join("\r\n");
}
