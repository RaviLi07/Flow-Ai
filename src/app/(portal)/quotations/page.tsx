"use client";

import * as React from "react";
import { apiRequest } from "@/lib/api-client";
import { formatCurrency, formatDate } from "@/lib/format";
import { Panel, PanelHeader } from "@/components/ui/card";
import { DataTable, Td, Th } from "@/components/ui/table";
import { StatusText } from "@/components/ui/badge";
import { EmptyState, ErrorBanner, LoadingRows } from "@/components/ui/states";

interface QuotationRow {
  id: string;
  quoteNumber: string;
  rfqNumber: string;
  rfqTitle: string;
  supplierName: string;
  totalAmount: string;
  deliveryDays: number;
  paymentTerms: string;
  status: string;
  createdAt: string;
}

export default function QuotationsPage() {
  const [rows, setRows] = React.useState<QuotationRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    apiRequest<QuotationRow[]>("/api/v1/quotations")
      .then(setRows)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load quotations"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Supplier Quotations
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Consolidated ledger of commercial bids submitted across all tenant RFQs.
        </p>
      </div>

      <ErrorBanner message={error} />

      <Panel>
        <PanelHeader title={`Quotations (${rows.length})`} />
        {loading ? (
          <LoadingRows />
        ) : rows.length === 0 ? (
          <EmptyState title="No quotations yet" description="Quotations recorded on RFQs will appear here." />
        ) : (
          <DataTable>
            <thead>
              <tr>
                <Th>Quote #</Th>
                <Th>RFQ</Th>
                <Th>Supplier</Th>
                <Th align="right">Total</Th>
                <Th align="right">Delivery</Th>
                <Th>Terms</Th>
                <Th>Status</Th>
                <Th>Date</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((q) => (
                <tr key={q.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <Td mono>{q.quoteNumber}</Td>
                  <Td>
                    <p className="font-mono text-xs">{q.rfqNumber}</p>
                    <p className="text-xs text-slate-500">{q.rfqTitle}</p>
                  </Td>
                  <Td className="font-medium">{q.supplierName}</Td>
                  <Td align="right" mono>{formatCurrency(q.totalAmount)}</Td>
                  <Td align="right" mono>{q.deliveryDays} days</Td>
                  <Td mono>{q.paymentTerms}</Td>
                  <Td><StatusText status={q.status} /></Td>
                  <Td mono>{formatDate(q.createdAt)}</Td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </Panel>
    </div>
  );
}
