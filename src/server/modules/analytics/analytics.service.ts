import { eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import {
  approvalSteps,
  budgets,
  departments,
  invoices,
  purchaseOrders,
  requisitions,
  rfqs,
  suppliers,
} from "@/server/db/schema";
import { ApprovalStatus } from "@/lib/contracts/enums";
import { roundMoney, toDecimal } from "@/lib/decimal";
import { getReorderAlerts, listInventoryBalances } from "@/server/modules/inventory/inventory.service";

export async function getAnalyticsOverview(tenantId: string) {
  const [
    deptRows,
    budgetRows,
    prRows,
    stepRows,
    rfqRows,
    poRows,
    invRows,
    supRows,
    balances,
    reorderAlerts,
  ] = await Promise.all([
    db.select().from(departments).where(eq(departments.tenantId, tenantId)),
    db.select().from(budgets).where(eq(budgets.tenantId, tenantId)),
    db.select().from(requisitions).where(eq(requisitions.tenantId, tenantId)),
    db.select().from(approvalSteps).where(eq(approvalSteps.tenantId, tenantId)),
    db.select().from(rfqs).where(eq(rfqs.tenantId, tenantId)),
    db.select().from(purchaseOrders).where(eq(purchaseOrders.tenantId, tenantId)),
    db.select().from(invoices).where(eq(invoices.tenantId, tenantId)),
    db.select().from(suppliers).where(eq(suppliers.tenantId, tenantId)),
    listInventoryBalances(tenantId),
    getReorderAlerts(tenantId),
  ]);

  const deptMap = new Map(deptRows.map((d) => [d.id, d]));
  const supMap = new Map(supRows.map((s) => [s.id, s]));

  const totalBudget = budgetRows.reduce(
    (acc, b) => acc.plus(toDecimal(b.allocatedAmount)),
    toDecimal(0)
  );
  const totalCommitted = budgetRows.reduce(
    (acc, b) => acc.plus(toDecimal(b.committedAmount)),
    toDecimal(0)
  );
  const totalSpent = budgetRows.reduce(
    (acc, b) => acc.plus(toDecimal(b.spentAmount)),
    toDecimal(0)
  );

  const totalPoSpend = poRows.reduce(
    (acc, p) => acc.plus(toDecimal(p.totalAmount)),
    toDecimal(0)
  );
  const totalInventoryValue = balances.reduce(
    (acc, b) => acc.plus(toDecimal(b.stockValue)),
    toDecimal(0)
  );

  const spendByDepartment = budgetRows.map((b) => {
    const dept = deptMap.get(b.departmentId);
    const allocated = Number(b.allocatedAmount);
    const utilized = Number(b.spentAmount) + Number(b.committedAmount);
    return {
      departmentId: b.departmentId,
      departmentName: dept?.name || b.departmentId,
      costCenter: dept?.costCenter || "",
      allocated: b.allocatedAmount,
      committed: b.committedAmount,
      spent: b.spentAmount,
      utilizationPct: allocated > 0 ? Number(((utilized / allocated) * 100).toFixed(1)) : 0,
    };
  });

  const spendBySupplierMap = new Map<string, { supplierName: string; poCount: number; totalSpend: number; rating: number }>();
  for (const po of poRows) {
    const sup = supMap.get(po.supplierId);
    const current = spendBySupplierMap.get(po.supplierId) || {
      supplierName: sup?.name || po.supplierId,
      poCount: 0,
      totalSpend: 0,
      rating: Number(sup?.rating || 0),
    };
    current.poCount += 1;
    current.totalSpend += Number(po.totalAmount);
    spendBySupplierMap.set(po.supplierId, current);
  }

  const spendBySupplier = Array.from(spendBySupplierMap.entries())
    .map(([supplierId, v]) => ({
      supplierId,
      supplierName: v.supplierName,
      poCount: v.poCount,
      totalSpend: roundMoney(v.totalSpend),
      rating: v.rating,
    }))
    .sort((a, b) => Number(b.totalSpend) - Number(a.totalSpend));

  return {
    kpis: {
      totalBudget: roundMoney(totalBudget),
      totalCommitted: roundMoney(totalCommitted),
      totalSpent: roundMoney(totalSpent),
      totalPoSpend: roundMoney(totalPoSpend),
      totalInventoryValue: roundMoney(totalInventoryValue),
      openRequisitions: prRows.filter((p) => p.status !== "CONVERTED" && p.status !== "REJECTED").length,
      pendingApprovals: stepRows.filter((s) => s.status === ApprovalStatus.PENDING).length,
      activeRfqs: rfqRows.filter((r) => r.status === "PUBLISHED" || r.status === "EVALUATION").length,
      openPurchaseOrders: poRows.filter((p) => p.status !== "RECEIVED" && p.status !== "CANCELLED").length,
      invoiceDiscrepancies: invRows.filter((i) => i.status === "DISCREPANCY").length,
      reorderAlertCount: reorderAlerts.length,
      verifiedSuppliers: supRows.filter((s) => s.status === "VERIFIED").length,
    },
    spendByDepartment,
    spendBySupplier,
    reorderAlerts,
  };
}
