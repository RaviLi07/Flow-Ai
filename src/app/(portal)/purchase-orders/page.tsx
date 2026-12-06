"use client";

import * as React from "react";
import { apiDownload, apiRequest } from "@/lib/api-client";
import { formatCurrency } from "@/lib/format";
import { Panel, PanelHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DataTable, Td, Th } from "@/components/ui/table";
import { StatusText } from "@/components/ui/badge";
import { ErrorBanner, LoadingRows } from "@/components/ui/states";

interface PoRow {
  id: string;
  poNumber: string;
  supplierName: string;
  warehouseName: string;
  status: string;
  revision: number;
  totalAmount: string;
  paymentTerms: string;
  expectedDelivery: string | null;
}

export default function PurchaseOrdersPage() {
  const [rows, setRows] = React.useState<PoRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setError(null);
    try {
      const data = await apiRequest<PoRow[]>("/api/v1/purchase-orders");
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load purchase orders");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  async function action(id: string, endpoint: string) {
    setError(null);
    try {
      await apiRequest(`/api/v1/purchase-orders/${id}/${endpoint}`, { method: "POST" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Purchase Orders
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Approve, issue, track supplier acknowledgements, and export formal PDF purchase orders.
        </p>
      </div>

      <ErrorBanner message={error} />

      <Panel>
        <PanelHeader title={`Purchase Orders (${rows.length})`} />
        {loading ? (
          <LoadingRows />
        ) : (
          <DataTable>
            <thead>
              <tr>
                <Th>PO Number</Th>
                <Th>Supplier</Th>
                <Th>Destination</Th>
                <Th>Terms</Th>
                <Th>Status</Th>
                <Th align="right">Total</Th>
                <Th align="right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((po) => (
                <tr key={po.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <Td mono>
                    {po.poNumber} <span className="text-slate-400">r{po.revision}</span>
                  </Td>
                  <Td className="font-medium">{po.supplierName}</Td>
                  <Td>{po.warehouseName}</Td>
                  <Td mono>{po.paymentTerms}</Td>
                  <Td><StatusText status={po.status} /></Td>
                  <Td align="right" mono>{formatCurrency(po.totalAmount)}</Td>
                  <Td align="right">
                    <div className="inline-flex items-center gap-2">
                      {po.status === "DRAFT" && (
                        <Button size="sm" onClick={() => action(po.id, "approve")}>Approve</Button>
                      )}
                      {po.status === "APPROVED" && (
                        <Button size="sm" onClick={() => action(po.id, "issue")}>Issue</Button>
                      )}
                      {po.status === "ISSUED" && (
                        <Button size="sm" variant="secondary" onClick={() => action(po.id, "acknowledge")}>
                          Acknowledge
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => apiDownload(`/api/v1/purchase-orders/${po.id}/pdf`, `${po.poNumber}.pdf`)}
                      >
                        PDF
                      </Button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </Panel>
    </div>
  );
}
