import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { getAnalyticsOverview } from "./analytics.service";

export async function generateAnalyticsExcel(tenantId: string): Promise<Buffer> {
  const overview = await getAnalyticsOverview(tenantId);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "ProcureFlow AI";
  workbook.created = new Date();

  const kpiSheet = workbook.addWorksheet("Executive Summary");
  kpiSheet.columns = [
    { header: "Metric", key: "metric", width: 32 },
    { header: "Value", key: "value", width: 22 },
  ];
  kpiSheet.addRows([
    { metric: "Total Allocated Budget (USD)", value: overview.kpis.totalBudget },
    { metric: "Committed Spend (USD)", value: overview.kpis.totalCommitted },
    { metric: "Actual Spent (USD)", value: overview.kpis.totalSpent },
    { metric: "Purchase Order Volume (USD)", value: overview.kpis.totalPoSpend },
    { metric: "Inventory Valuation (USD)", value: overview.kpis.totalInventoryValue },
    { metric: "Pending Approvals", value: overview.kpis.pendingApprovals },
    { metric: "Invoice Discrepancies", value: overview.kpis.invoiceDiscrepancies },
    { metric: "Reorder Alerts", value: overview.kpis.reorderAlertCount },
  ]);

  const deptSheet = workbook.addWorksheet("Department Budgets");
  deptSheet.columns = [
    { header: "Department", key: "departmentName", width: 28 },
    { header: "Cost Center", key: "costCenter", width: 14 },
    { header: "Allocated", key: "allocated", width: 16 },
    { header: "Committed", key: "committed", width: 16 },
    { header: "Spent", key: "spent", width: 16 },
    { header: "Utilization %", key: "utilizationPct", width: 14 },
  ];
  deptSheet.addRows(overview.spendByDepartment);

  const supSheet = workbook.addWorksheet("Supplier Spend");
  supSheet.columns = [
    { header: "Supplier", key: "supplierName", width: 30 },
    { header: "PO Count", key: "poCount", width: 12 },
    { header: "Total Spend (USD)", key: "totalSpend", width: 18 },
    { header: "Rating", key: "rating", width: 10 },
  ];
  supSheet.addRows(overview.spendBySupplier);

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export async function generateAnalyticsPdf(tenantId: string): Promise<Buffer> {
  const overview = await getAnalyticsOverview(tenantId);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: "A4" });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fontSize(18).fillColor("#0f172a").text("ProcureFlow AI — Executive Spend & Inventory Report");
    doc.fontSize(9.5).fillColor("#64748b").text(`Generated ${new Date().toISOString()}`);
    doc.moveDown(1);

    doc.fontSize(12).fillColor("#0f172a").text("Key Performance Indicators");
    doc.moveDown(0.4);
    doc.fontSize(10).fillColor("#334155");
    doc.text(`Total Allocated Budget: $${overview.kpis.totalBudget}`);
    doc.text(`Committed Spend: $${overview.kpis.totalCommitted}`);
    doc.text(`Actual Spent: $${overview.kpis.totalSpent}`);
    doc.text(`Purchase Order Spend: $${overview.kpis.totalPoSpend}`);
    doc.text(`Inventory Valuation: $${overview.kpis.totalInventoryValue}`);
    doc.text(
      `Pending Approvals: ${overview.kpis.pendingApprovals}  |  Invoice Discrepancies: ${overview.kpis.invoiceDiscrepancies}  |  Reorder Alerts: ${overview.kpis.reorderAlertCount}`
    );

    doc.moveDown(1);
    doc.fontSize(12).fillColor("#0f172a").text("Department Budget Utilization");
    doc.moveDown(0.4);
    for (const d of overview.spendByDepartment) {
      doc
        .fontSize(9.5)
        .fillColor("#334155")
        .text(
          `${d.departmentName} (${d.costCenter}): Allocated $${d.allocated} | Spent $${d.spent} | Committed $${d.committed} (${d.utilizationPct}%)`
        );
    }

    doc.moveDown(1);
    doc.fontSize(12).fillColor("#0f172a").text("Top Suppliers by PO Spend");
    doc.moveDown(0.4);
    for (const s of overview.spendBySupplier) {
      doc
        .fontSize(9.5)
        .fillColor("#334155")
        .text(`${s.supplierName}: ${s.poCount} POs — $${s.totalSpend} (Rating ${s.rating}/5)`);
    }

    doc.end();
  });
}
