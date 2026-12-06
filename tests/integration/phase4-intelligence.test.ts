import { beforeAll, describe, expect, it } from "vitest";
import { resetDbForTests } from "@/server/db/client";
import { ensureDatabaseReady } from "@/server/db/migrate";
import { DEFAULT_TENANT_ID } from "@/server/db/seed";
import { getAnalyticsOverview } from "@/server/modules/analytics/analytics.service";
import {
  generateAnalyticsExcel,
  generateAnalyticsPdf,
} from "@/server/modules/analytics/export.service";
import { runCopilotQuery } from "@/server/modules/copilot/copilot.service";

describe("Phase 4 — Analytics, Exports & Procurement Copilot", () => {
  beforeAll(async () => {
    resetDbForTests();
    await ensureDatabaseReady();
  });

  it("computes tenant spend, budget utilization, and supplier aggregations", async () => {
    const overview = await getAnalyticsOverview(DEFAULT_TENANT_ID);
    expect(Number(overview.kpis.totalBudget)).toBeGreaterThan(0);
    expect(overview.spendByDepartment.length).toBeGreaterThanOrEqual(4);
    expect(overview.spendBySupplier.length).toBeGreaterThanOrEqual(2);
  });

  it("exports real Excel (.xlsx) and PDF analytics artifacts", async () => {
    const xlsx = await generateAnalyticsExcel(DEFAULT_TENANT_ID);
    expect(xlsx.length).toBeGreaterThan(1000);
    // XLSX is a ZIP archive starting with PK
    expect(xlsx.subarray(0, 2).toString("ascii")).toBe("PK");

    const pdf = await generateAnalyticsPdf(DEFAULT_TENANT_ID);
    expect(pdf.length).toBeGreaterThan(500);
    expect(pdf.subarray(0, 4).toString("ascii")).toBe("%PDF");
  });

  it("answers live procurement copilot queries across intents", async () => {
    const stockRes = await runCopilotQuery(DEFAULT_TENANT_ID, "Show low stock reorder alerts");
    expect(stockRes.intent).toBe("INVENTORY_REORDER");
    expect(stockRes.highlights.length).toBeGreaterThan(0);

    const budgetRes = await runCopilotQuery(DEFAULT_TENANT_ID, "Summarize department budget spend");
    expect(budgetRes.intent).toBe("BUDGET_AND_SPEND");
  });
});
