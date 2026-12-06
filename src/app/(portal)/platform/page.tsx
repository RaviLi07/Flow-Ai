"use client";

import * as React from "react";
import { apiRequest } from "@/lib/api-client";
import { formatCurrency } from "@/lib/format";
import { Panel, PanelHeader } from "@/components/ui/card";
import { DataTable, Td, Th } from "@/components/ui/table";
import { StatusText } from "@/components/ui/badge";
import { ErrorBanner, LoadingRows } from "@/components/ui/states";

interface PlatformMetrics {
  totalTenants: number;
  activeTenants: number;
  totalUsers: number;
  totalRequisitions: number;
  totalPurchaseOrders: number;
  totalInvoices: number;
  totalPoVolumeUsd: string;
}

interface TenantRow {
  id: string;
  name: string;
  slug: string;
  currency: string;
  plan: string;
  status: string;
}

export default function PlatformPage() {
  const [metrics, setMetrics] = React.useState<PlatformMetrics | null>(null);
  const [tenants, setTenants] = React.useState<TenantRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    Promise.all([
      apiRequest<PlatformMetrics>("/api/v1/platform/metrics"),
      apiRequest<TenantRow[]>("/api/v1/platform/tenants"),
    ])
      .then(([m, t]) => {
        setMetrics(m);
        setTenants(t);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Super Admin access required"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Platform Administration
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Multi-tenant governance metrics and enterprise workspace directory.
        </p>
      </div>

      <ErrorBanner message={error} />

      {loading ? (
        <Panel><LoadingRows /></Panel>
      ) : (
        <>
          {metrics && (
            <div className="grid gap-4 sm:grid-cols-4">
              {[
                { label: "Active Tenants", value: String(metrics.activeTenants) },
                { label: "Total Users", value: String(metrics.totalUsers) },
                { label: "Purchase Orders", value: String(metrics.totalPurchaseOrders) },
                { label: "Platform PO Volume", value: formatCurrency(metrics.totalPoVolumeUsd) },
              ].map((m) => (
                <div
                  key={m.label}
                  className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <p className="text-xs text-slate-500 dark:text-slate-400">{m.label}</p>
                  <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                    {m.value}
                  </p>
                </div>
              ))}
            </div>
          )}

          <Panel>
            <PanelHeader title={`Provisioned Tenants (${tenants.length})`} />
            <DataTable>
              <thead>
                <tr>
                  <Th>Organization</Th>
                  <Th>Slug</Th>
                  <Th>Plan</Th>
                  <Th>Currency</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {tenants.map((t) => (
                  <tr key={t.id}>
                    <Td className="font-medium">{t.name}</Td>
                    <Td mono>{t.slug}</Td>
                    <Td mono>{t.plan}</Td>
                    <Td mono>{t.currency}</Td>
                    <Td><StatusText status={t.status} /></Td>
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
