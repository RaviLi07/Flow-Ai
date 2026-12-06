"use client";

import * as React from "react";
import { apiRequest } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { Panel, PanelHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import { DataTable, Td, Th } from "@/components/ui/table";
import { StatusText } from "@/components/ui/badge";
import { ErrorBanner, LoadingRows } from "@/components/ui/states";

interface GrnRow {
  id: string;
  grnNumber: string;
  poNumber: string;
  deliveryNoteRef: string | null;
  status: string;
  createdAt: string;
  items: Array<{ id: string; description: string; quantityReceived: string }>;
}

interface PoOption {
  id: string;
  poNumber: string;
  warehouseId: string | null;
  items: Array<{ id: string; productId: string | null; description: string; quantityOrdered: string }>;
}

interface Warehouse {
  id: string;
  name: string;
  code: string;
}

export default function GrnsPage() {
  const [rows, setRows] = React.useState<GrnRow[]>([]);
  const [pos, setPos] = React.useState<PoOption[]>([]);
  const [warehouses, setWarehouses] = React.useState<Warehouse[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState(false);

  const [purchaseOrderId, setPurchaseOrderId] = React.useState("");
  const [warehouseId, setWarehouseId] = React.useState("");
  const [deliveryNoteRef, setDeliveryNoteRef] = React.useState("");

  const loadData = React.useCallback(async () => {
    setError(null);
    try {
      const [gRows, poRows, whRows] = await Promise.all([
        apiRequest<GrnRow[]>("/api/v1/grns"),
        apiRequest<PoOption[]>("/api/v1/purchase-orders"),
        apiRequest<Warehouse[]>("/api/v1/warehouses"),
      ]);
      setRows(gRows);
      setPos(poRows);
      setWarehouses(whRows);
      if (poRows[0] && !purchaseOrderId) setPurchaseOrderId(poRows[0].id);
      if (whRows[0] && !warehouseId) setWarehouseId(whRows[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load GRNs");
    } finally {
      setLoading(false);
    }
  }, [purchaseOrderId, warehouseId]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const po = pos.find((p) => p.id === purchaseOrderId);
    if (!po || !po.items.length) return;
    try {
      await apiRequest("/api/v1/grns", {
        method: "POST",
        body: JSON.stringify({
          purchaseOrderId: po.id,
          warehouseId: warehouseId || po.warehouseId || warehouses[0]?.id,
          deliveryNoteRef,
          items: po.items.map((i) => ({
            purchaseOrderItemId: i.id,
            productId: i.productId,
            description: i.description,
            quantityReceived: Number(i.quantityOrdered),
            quantityRejected: 0,
          })),
        }),
      });
      setOpen(false);
      setDeliveryNoteRef("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create GRN");
    }
  }

  async function handlePost(id: string) {
    try {
      await apiRequest(`/api/v1/grns/${id}/post`, { method: "POST" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to post GRN");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Goods Receipt Notes
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Receive supplier shipments against purchase orders and post directly into warehouse inventory.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>Create GRN</Button>
      </div>

      <ErrorBanner message={error} />

      <Panel>
        <PanelHeader title={`Receipts (${rows.length})`} />
        {loading ? (
          <LoadingRows />
        ) : (
          <DataTable>
            <thead>
              <tr>
                <Th>GRN #</Th>
                <Th>PO #</Th>
                <Th>Delivery Ref</Th>
                <Th>Items</Th>
                <Th>Status</Th>
                <Th>Date</Th>
                <Th align="right">Action</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((g) => (
                <tr key={g.id}>
                  <Td mono>{g.grnNumber}</Td>
                  <Td mono>{g.poNumber}</Td>
                  <Td mono>{g.deliveryNoteRef || "—"}</Td>
                  <Td>{g.items.length} line(s)</Td>
                  <Td><StatusText status={g.status} /></Td>
                  <Td mono>{formatDate(g.createdAt)}</Td>
                  <Td align="right">
                    {g.status === "DRAFT" && (
                      <Button size="sm" onClick={() => handlePost(g.id)}>
                        Post to Inventory
                      </Button>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </Panel>

      <Modal open={open} onClose={() => setOpen(false)} title="Create Goods Receipt Note">
        <form onSubmit={handleCreate} className="space-y-4">
          <Select label="Purchase Order" value={purchaseOrderId} onChange={(e) => setPurchaseOrderId(e.target.value)}>
            {pos.map((p) => (
              <option key={p.id} value={p.id}>{p.poNumber}</option>
            ))}
          </Select>
          <Select label="Receiving Warehouse" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>{w.code} — {w.name}</option>
            ))}
          </Select>
          <Input label="Carrier / Delivery Note Reference" placeholder="DN-88412" value={deliveryNoteRef} onChange={(e) => setDeliveryNoteRef(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Create Draft GRN</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
