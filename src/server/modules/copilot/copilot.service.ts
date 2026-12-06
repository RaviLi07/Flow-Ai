import { eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { invoices, purchaseOrders, requisitions } from "@/server/db/schema";
import { getAnalyticsOverview } from "@/server/modules/analytics/analytics.service";

export interface CopilotResponse {
  answer: string;
  intent: string;
  highlights: Array<{ label: string; value: string }>;
  recommendations: string[];
}

export async function runCopilotQuery(
  tenantId: string,
  prompt: string
): Promise<CopilotResponse> {
  const q = prompt.toLowerCase();
  const [overview, invRows, prRows, poRows] = await Promise.all([
    getAnalyticsOverview(tenantId),
    db.select().from(invoices).where(eq(invoices.tenantId, tenantId)),
    db.select().from(requisitions).where(eq(requisitions.tenantId, tenantId)),
    db.select().from(purchaseOrders).where(eq(purchaseOrders.tenantId, tenantId)),
  ]);

  if (q.includes("reorder") || q.includes("stock") || q.includes("inventory") || q.includes("low")) {
    const alerts = overview.reorderAlerts;
    const list = alerts
      .map((a) => `${a.sku} (${a.productName}) at ${a.warehouseCode}: ${a.quantityOnHand} on hand vs reorder point ${a.reorderPoint}`)
      .join("; ");
    return {
      intent: "INVENTORY_REORDER",
      answer:
        alerts.length > 0
          ? `${alerts.length} SKU balance(s) are at or below reorder threshold: ${list}.`
          : "All warehouse inventory balances are currently above configured reorder thresholds.",
      highlights: [
        { label: "Low-Stock SKUs", value: String(alerts.length) },
        { label: "Total Inventory Value", value: `$${overview.kpis.totalInventoryValue}` },
      ],
      recommendations: alerts.slice(0, 3).map(
        (a) => `Raise requisition for ${a.suggestedReorderQty} ${a.unit} of ${a.productName} (${a.sku}) for ${a.warehouseName}.`
      ),
    };
  }

  if (q.includes("invoice") || q.includes("match") || q.includes("discrepancy") || q.includes("variance")) {
    const flagged = invRows.filter((i) => i.status === "DISCREPANCY");
    return {
      intent: "INVOICE_THREE_WAY_MATCH",
      answer:
        flagged.length > 0
          ? `${flagged.length} invoice(s) currently have 3-way match discrepancies: ${flagged
              .map((i) => `${i.invoiceNumber} ($${i.totalAmount} — ${i.matchResult})`)
              .join(", ")}.`
          : "All recorded invoices have cleared 3-way matching without discrepancies.",
      highlights: [
        { label: "Total Invoices", value: String(invRows.length) },
        { label: "Discrepancies", value: String(flagged.length) },
      ],
      recommendations:
        flagged.length > 0
          ? [
              "Post pending Goods Receipt Notes before re-running 3-way match.",
              "Verify supplier unit price variances above the 2% tolerance threshold.",
            ]
          : ["Approve matched invoices for ERP handoff."],
    };
  }

  if (q.includes("budget") || q.includes("spend") || q.includes("department")) {
    const topDept = [...overview.spendByDepartment].sort(
      (a, b) => b.utilizationPct - a.utilizationPct
    )[0];
    return {
      intent: "BUDGET_AND_SPEND",
      answer: `Total FY budget is $${overview.kpis.totalBudget} with $${overview.kpis.totalSpent} spent and $${overview.kpis.totalCommitted} committed across ${overview.spendByDepartment.length} departments.${
        topDept
          ? ` Highest utilization is ${topDept.departmentName} at ${topDept.utilizationPct}%.`
          : ""
      }`,
      highlights: [
        { label: "Allocated Budget", value: `$${overview.kpis.totalBudget}` },
        { label: "Actual Spent", value: `$${overview.kpis.totalSpent}` },
        { label: "Committed", value: `$${overview.kpis.totalCommitted}` },
        { label: "PO Volume", value: `$${overview.kpis.totalPoSpend}` },
      ],
      recommendations: [
        "Consolidate recurring IT and Electronics requisitions into quarterly RFQs for volume discounts.",
        "Review departments above 60% budget utilization before approving non-urgent PRs.",
      ],
    };
  }

  if (q.includes("approval") || q.includes("pending") || q.includes("requisition") || q.includes("pr")) {
    const pendingPrs = prRows.filter((p) => p.status === "IN_APPROVAL");
    return {
      intent: "APPROVAL_QUEUE",
      answer: `There are ${overview.kpis.pendingApprovals} pending approval step(s) across ${pendingPrs.length} requisition(s) awaiting review${
        pendingPrs.length
          ? `: ${pendingPrs.map((p) => `${p.prNumber} (${p.title}, $${p.totalAmount})`).join(", ")}.`
          : "."
      }`,
      highlights: [
        { label: "Pending Approval Steps", value: String(overview.kpis.pendingApprovals) },
        { label: "Open Requisitions", value: String(overview.kpis.openRequisitions) },
      ],
      recommendations: [
        "Open the Approvals inbox to clear high-priority requisitions blocking RFQ publication.",
      ],
    };
  }

  // Executive general summary
  return {
    intent: "EXECUTIVE_OVERVIEW",
    answer: `Across your tenant there are ${prRows.length} requisitions, ${poRows.length} purchase orders ($${overview.kpis.totalPoSpend} volume), ${overview.kpis.pendingApprovals} pending approval steps, ${overview.kpis.reorderAlertCount} low-stock alerts, and ${overview.kpis.invoiceDiscrepancies} invoice discrepancies.`,
    highlights: [
      { label: "PO Volume", value: `$${overview.kpis.totalPoSpend}` },
      { label: "Pending Approvals", value: String(overview.kpis.pendingApprovals) },
      { label: "Low-Stock Alerts", value: String(overview.kpis.reorderAlertCount) },
      { label: "Invoice Discrepancies", value: String(overview.kpis.invoiceDiscrepancies) },
    ],
    recommendations: [
      "Ask about 'reorder alerts', 'budget utilization', 'pending approvals', or 'invoice discrepancies' for targeted analysis.",
    ],
  };
}
