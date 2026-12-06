"use client";

import * as React from "react";
import { apiRequest } from "@/lib/api-client";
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
  status: string;
  totalAmount: string;
  expectedDelivery: string | null;
}

export default function SupplierPortalPage() {
  const [pos, setPos] = React.useState<PoRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    try {
      const data = await apiRequest<PoRow[]>("/api/v1/purchase-orders");
      setPos(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load supplier orders");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  async function acknowledge(id: string) {
    try {
      await apiRequest(`/api/v1/purchase-orders/${id}/acknowledge`, { method: "POST" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to acknowledge PO");
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Supplier Portal
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Review issued purchase orders and confirm supplier delivery acknowledgements.
        </p>
      </div>

      <ErrorBanner message={error} />

      <Panel>
        <PanelHeader title="Issued Purchase Orders" />
        {loading ? (
          <LoadingRows />
        ) : (
          <DataTable>
            <thead>
              <tr>
                <Th>PO #</Th>
                <Th>Supplier</Th>
                <Th>Expected Delivery</Th>
                <Th align="right">Total</Th>
                <Th>Status</Th>
                <Th align="right">Action</Th>
              </tr>
            </thead>
            <tbody>
              {pos.map((po) => (
                <tr key={po.id}>
                  <Td mono>{po.poNumber}</Td>
                  <Td className="font-medium">{po.supplierName}</Td>
                  <Td mono>{po.expectedDelivery || "—"}</Td>
                  <Td align="right" mono>{formatCurrency(po.totalAmount)}</Td>
                  <Td><StatusText status={po.status} /></Td>
                  <Td align="right">
                    {po.status === "ISSUED" && (
                      <Button size="sm" onClick={() => acknowledge(po.id)}>
                        Acknowledge Order
                      </Button>
                    )}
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
