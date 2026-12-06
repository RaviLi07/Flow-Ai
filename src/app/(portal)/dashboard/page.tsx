"use client";

import * as React from "react";
import Link from "next/link";
import { apiRequest } from "@/lib/api-client";
import { formatCurrency } from "@/lib/format";
import { Panel, PanelHeader } from "@/components/ui/card";
import { DataTable, Td, Th } from "@/components/ui/table";
import { ErrorBanner, LoadingRows } from "@/components/ui/states";
import { Button } from "@/components/ui/button";

interface AnalyticsData {
  kpis: {
    totalBudget: string;
    totalCommitted: string;
    totalSpent: string;
    totalPoSpend: string;
    totalInventoryValue: string;
    openRequisitions: number;
    pendingApprovals: number;
    activeRfqs: number;
    openPurchaseOrders: number;
    invoiceDiscrepancies: number;
    reorderAlertCount: number;
    verifiedSuppliers: number;
  };
  spendByDepartment: Array<{
    departmentId: string;
    departmentName: string;
    costCenter: string;
    allocated: string;
    committed: string;
    spent: string;
    utilizationPct: number;
  }>;
  spendBySupplier: Array<{
    supplierId: string;
    supplierName: string;
    poCount: number;
    totalSpend: string;
    rating: number;
  }>;
  reorderAlerts: Array<{
    id: string;
    sku: string;
    productName: string;
    warehouseCode: string;
    quantityOnHand: string;
    reorderPoint: number;
    suggestedReorderQty: number;
  }>;
}

export default function DashboardPage() {
  const [data, setData] = React.useState<AnalyticsData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    apiRequest<AnalyticsData>("/api/v1/analytics/overview")
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Panel>
        <LoadingRows rows={6} />
      </Panel>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Executive Procurement Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Real-time spend governance, approval queue, and warehouse replenishment status.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/requisitions">
            <Button>New Requisition</Button>
          </Link>
          <Link href="/copilot">
            <Button variant="secondary">Ask Copilot</Button>
          </Link>
        </div>
      </div>

      <ErrorBanner message={error} />

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "FY Allocated Budget",
                value: formatCurrency(data.kpis.totalBudget),
                sub: `${formatCurrency(data.kpis.totalSpent)} spent · ${formatCurrency(data.kpis.totalCommitted)} committed`,
              },
              {
                label: "Purchase Order Volume",
                value: formatCurrency(data.kpis.totalPoSpend),
                sub: `${data.kpis.openPurchaseOrders} open POs · ${data.kpis.verifiedSuppliers} verified vendors`,
              },
              {
                label: "Pending Approvals",
                value: String(data.kpis.pendingApprovals),
                sub: `${data.kpis.openRequisitions} open requisitions · ${data.kpis.activeRfqs} active RFQs`,
              },
              {
                label: "Operational Exceptions",
                value: String(data.kpis.reorderAlertCount + data.kpis.invoiceDiscrepancies),
                sub: `${data.kpis.reorderAlertCount} low-stock alerts · ${data.kpis.invoiceDiscrepancies} invoice discrepancies`,
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {stat.label}
                </p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                  {stat.value}
                </p>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  {stat.sub}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel>
              <PanelHeader
                title="Department Budget Utilization"
                description="Committed and actual spend against fiscal year allocations"
                action={
                  <Link href="/analytics" className="text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-400">
                    Full Analytics
                  </Link>
                }
              />
              <DataTable>
                <thead>
                  <tr>
                    <Th>Department</Th>
                    <Th align="right">Allocated</Th>
                    <Th align="right">Spent</Th>
                    <Th align="right">Utilized</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.spendByDepartment.map((d) => (
                    <tr key={d.departmentId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <Td>
                        <span className="font-medium">{d.departmentName}</span>
                        <span className="ml-2 font-mono text-xs text-slate-400">{d.costCenter}</span>
                      </Td>
                      <Td align="right" mono>{formatCurrency(d.allocated)}</Td>
                      <Td align="right" mono>{formatCurrency(d.spent)}</Td>
                      <Td align="right" mono>{d.utilizationPct}%</Td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </Panel>

            <Panel>
              <PanelHeader
                title="Low-Stock Reorder Alerts"
                description="Warehouse balances at or below reorder threshold"
                action={
                  <Link href="/inventory" className="text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-400">
                    Manage Inventory
                  </Link>
                }
              />
              <DataTable>
                <thead>
                  <tr>
                    <Th>SKU / Item</Th>
                    <Th>Warehouse</Th>
                    <Th align="right">On Hand</Th>
                    <Th align="right">Reorder Pt</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.reorderAlerts.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <Td>
                        <p className="font-medium text-slate-900 dark:text-slate-100">{a.productName}</p>
                        <p className="font-mono text-xs text-slate-500">{a.sku}</p>
                      </Td>
                      <Td mono>{a.warehouseCode}</Td>
                      <Td align="right" mono className="text-red-700 dark:text-red-400">
                        {a.quantityOnHand}
                      </Td>
                      <Td align="right" mono>{a.reorderPoint}</Td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
