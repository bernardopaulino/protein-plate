import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { opsCounters } from "@/server/db/schema";
import { countOps } from "@/server/services/ops-counters";
import { alertEmail, markAlertsSent, newOpsAlerts } from "@/server/services/ops-alerts";
import { createTestD1, type TestD1 } from "./d1";

let t: TestD1;
beforeAll(async () => {
  t = await createTestD1();
});
afterAll(async () => {
  await t?.dispose();
});
beforeEach(async () => {
  await t.db.delete(opsCounters);
});

const NOW = Date.UTC(2026, 11, 18, 15);
const DAY = 86_400_000;

describe("alertas de hora a hora", () => {
  it("vê hoje e ontem, ignora anteontem e cada alerta sai no máximo uma vez por dia", async () => {
    await countOps(t.db, { "recipes.5xx": 1 }, NOW - 2 * DAY);
    expect(await newOpsAlerts(t.db, NOW)).toEqual([]);

    await countOps(t.db, { "actions.error": 1 }, NOW - DAY);
    await countOps(t.db, { "recipes.error.service_unavailable": 3 }, NOW);
    const alerts = await newOpsAlerts(t.db, NOW);
    expect(alerts).toEqual(["server_errors", "global_limit"]);

    await markAlertsSent(t.db, alerts, NOW);
    expect(await newOpsAlerts(t.db, NOW + 60 * 60 * 1000)).toEqual([]);
    // The next day the window ("since yesterday") still holds the limit reached today: once more
    await countOps(t.db, { "recipes.5xx": 1 }, NOW + DAY);
    expect(await newOpsAlerts(t.db, NOW + DAY)).toEqual(["server_errors", "global_limit"]);
    // Two days later, only what is still happening
    expect(await newOpsAlerts(t.db, NOW + 3 * DAY)).toEqual([]);
  });

  it("o email diz o quê, sem dados pessoais, num formato que o Email Routing aceita", () => {
    const raw = alertEmail({
      from: "alertas@protein-plate.app",
      to: "dono@example.test",
      alerts: ["recipes_failing", "global_limit"],
      appUrl: "https://protein-plate.app",
      now: NOW,
    });
    const split = raw.indexOf("\r\n\r\n");
    const headers = raw.slice(0, split);
    const body = raw.slice(split + 4);
    expect(headers).toContain("From: Protein Plate <alertas@protein-plate.app>");
    expect(headers).toContain("To: dono@example.test");
    expect(headers).toContain("Subject: Protein Plate: 2 alertas");
    expect(headers).toMatch(/Message-ID: <[0-9a-f-]+@protein-plate\.app>/);
    expect(body).toContain("Mais de 5% das receitas pedidas ao modelo falharam");
    expect(body).toContain("AI_DAILY_LIMIT");
  });
});
