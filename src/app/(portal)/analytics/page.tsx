"use client";

import * as React from "react";
import { apiDownload, apiRequest } from "@/lib/api-client";
import { formatCurrency } from "@/lib/format";
import { Panel, PanelHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DataTable, Td, Th } from "@/components/ui/table";
import { ErrorBanner, LoadingRows } from "@/components/ui/states";

interface OverviewData {
  kpis: Record<string, string | number>;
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
}

export default function AnalyticsPage() {
  const [data, setData] = React.useState<OverviewData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    apiRequest<OverviewData>("/api/v1/analytics/overview")
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load analytics"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Analytics &amp; Executive Reporting
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Analyze departmental spend velocity, vendor concentration, and export audit-ready reports.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => apiDownload("/api/v1/analytics/export/excel", "procureflow-analytics.xlsx")}
          >
            Export Excel (.xlsx)
          </Button>
          <Button
            onClick={() => apiDownload("/api/v1/analytics/export/pdf", "procureflow-analytics.pdf")}
          >
            Export PDF Report
          </Button>
        </div>
      </div>

      <ErrorBanner message={error} />

      {loading || !data ? (
        <Panel><LoadingRows /></Panel>
      ) : (
        <>
          <Panel>
            <PanelHeader title="Department Budget Utilization" />
            <div className="divide-y divide-slate-100 px-5 dark:divide-slate-800">
              {data.spendByDepartment.map((d) => (
                <div key={d.departmentId} className="py-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {d.departmentName} <span className="font-mono text-xs text-slate-400">({d.costCenter})</span>
                    </span>
                    <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                      {formatCurrency(d.spent)} spent · {formatCurrency(d.committed)} committed / {formatCurrency(d.allocated)} ({d.utilizationPct}%)
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full bg-indigo-700 dark:bg-indigo-500"
                      style={{ width: `${Math.min(100, d.utilizationPct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Supplier Spend Concentration" />
            <DataTable>
              <thead>
                <tr>
                  <Th>Supplier</Th>
                  <Th align="right">PO Count</Th>
                  <Th align="right">Total Spend</Th>
                  <Th align="right">Quality Rating</Th>
                </tr>
              </thead>
              <tbody>
                {data.spendBySupplier.map((s) => (
                  <tr key={s.supplierId}>
                    <Td className="font-medium">{s.supplierName}</Td>
                    <Td align="right" mono>{s.poCount}</Td>
                    <Td align="right" mono>{formatCurrency(s.totalSpend)}</Td>
                    <Td align="right" mono>{s.rating} / 5.0</Td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </Panel>
        </>
      )}
    </div>
  );
}
