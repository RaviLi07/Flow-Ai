"use client";

import * as React from "react";
import { apiRequest } from "@/lib/api-client";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { Panel, PanelHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import { DataTable, Td, Th } from "@/components/ui/table";
import { ErrorBanner, LoadingRows } from "@/components/ui/states";

interface BalanceRow {
  id: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  productId: string;
  sku: string;
  productName: string;
  unit: string;
  quantityOnHand: string;
  reorderPoint: number;
  belowReorderPoint: boolean;
  stockValue: string;
}

interface LedgerRow {
  id: string;
  sku: string;
  productName: string;
  warehouseName: string;
  movementType: string;
  quantityDelta: string;
  referenceType: string;
  notes: string | null;
  createdAt: string;
}

interface Warehouse {
  id: string;
  code: string;
  name: string;
}

interface Product {
  id: string;
  sku: string;
  name: string;
}

export default function InventoryPage() {
  const [balances, setBalances] = React.useState<BalanceRow[]>([]);
  const [ledger, setLedger] = React.useState<LedgerRow[]>([]);
  const [warehouses, setWarehouses] = React.useState<Warehouse[]>([]);
  const [products, setProducts] = React.useState<Product[]>([]);
  const [tab, setTab] = React.useState<"balances" | "ledger">("balances");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [transferOpen, setTransferOpen] = React.useState(false);

  const [fromWh, setFromWh] = React.useState("");
  const [toWh, setToWh] = React.useState("");
  const [productId, setProductId] = React.useState("");
  const [qty, setQty] = React.useState("2");

  const loadData = React.useCallback(async () => {
    setError(null);
    try {
      const [bal, led, whs, prods] = await Promise.all([
        apiRequest<BalanceRow[]>("/api/v1/inventory/balances"),
        apiRequest<LedgerRow[]>("/api/v1/inventory/ledger"),
        apiRequest<Warehouse[]>("/api/v1/warehouses"),
        apiRequest<Product[]>("/api/v1/products"),
      ]);
      setBalances(bal);
      setLedger(led);
      setWarehouses(whs);
      setProducts(prods);
      if (whs[0] && !fromWh) setFromWh(whs[0].id);
      if (whs[1] && !toWh) setToWh(whs[1].id);
      if (prods[0] && !productId) setProductId(prods[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load inventory");
    } finally {
      setLoading(false);
    }
  }, [fromWh, toWh, productId]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleTransfer(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiRequest("/api/v1/inventory/transfers", {
        method: "POST",
        body: JSON.stringify({
          fromWarehouseId: fromWh,
          toWarehouseId: toWh,
          productId,
          quantity: Number(qty),
          notes: "Inter-warehouse rebalance transfer",
        }),
      });
      setTransferOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transfer failed");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Inventory &amp; Warehouse Ledger
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Live stock balances across facilities, reorder thresholds, and immutable movement ledger.
          </p>
        </div>
        <Button onClick={() => setTransferOpen(true)}>Transfer Stock</Button>
      </div>

      <ErrorBanner message={error} />

      <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setTab("balances")}
          className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
            tab === "balances"
              ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100"
              : "text-slate-600 dark:text-slate-400"
          }`}
        >
          Warehouse Balances ({balances.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("ledger")}
          className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
            tab === "ledger"
              ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100"
              : "text-slate-600 dark:text-slate-400"
          }`}
        >
          Stock Ledger ({ledger.length})
        </button>
      </div>

      <Panel>
        {loading ? (
          <LoadingRows />
        ) : tab === "balances" ? (
          <>
            <PanelHeader title="On-Hand Balances" />
            <DataTable>
              <thead>
                <tr>
                  <Th>SKU</Th>
                  <Th>Product</Th>
                  <Th>Warehouse</Th>
                  <Th align="right">On Hand</Th>
                  <Th align="right">Reorder Pt</Th>
                  <Th align="right">Valuation</Th>
                  <Th>Health</Th>
                </tr>
              </thead>
              <tbody>
                {balances.map((b) => (
                  <tr key={b.id}>
                    <Td mono>{b.sku}</Td>
                    <Td className="font-medium">{b.productName}</Td>
                    <Td>{b.warehouseCode} · {b.warehouseName}</Td>
                    <Td align="right" mono>{b.quantityOnHand} {b.unit}</Td>
                    <Td align="right" mono>{b.reorderPoint}</Td>
                    <Td align="right" mono>{formatCurrency(b.stockValue)}</Td>
                    <Td>
                      <span
                        className={`text-xs font-medium ${
                          b.belowReorderPoint
                            ? "text-red-700 dark:text-red-400"
                            : "text-emerald-700 dark:text-emerald-400"
                        }`}
                      >
                        {b.belowReorderPoint ? "Reorder Triggered" : "Healthy"}
                      </span>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </>
        ) : (
          <>
            <PanelHeader title="Stock Movement Ledger" />
            <DataTable>
              <thead>
                <tr>
                  <Th>Timestamp</Th>
                  <Th>SKU</Th>
                  <Th>Warehouse</Th>
                  <Th>Movement</Th>
                  <Th align="right">Delta</Th>
                  <Th>Notes</Th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((l) => (
                  <tr key={l.id}>
                    <Td mono>{formatDateTime(l.createdAt)}</Td>
                    <Td mono>{l.sku}</Td>
                    <Td>{l.warehouseName}</Td>
                    <Td mono>{l.movementType}</Td>
                    <Td align="right" mono>{l.quantityDelta}</Td>
                    <Td className="text-xs text-slate-500">{l.notes || l.referenceType}</Td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </>
        )}
      </Panel>

      <Modal open={transferOpen} onClose={() => setTransferOpen(false)} title="Inter-Warehouse Stock Transfer">
        <form onSubmit={handleTransfer} className="space-y-4">
          <Select label="From Warehouse" value={fromWh} onChange={(e) => setFromWh(e.target.value)}>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>{w.code} — {w.name}</option>
            ))}
          </Select>
          <Select label="To Warehouse" value={toWh} onChange={(e) => setToWh(e.target.value)}>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>{w.code} — {w.name}</option>
            ))}
          </Select>
          <Select label="Product SKU" value={productId} onChange={(e) => setProductId(e.target.value)}>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>
            ))}
          </Select>
          <Input label="Quantity" type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} required />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setTransferOpen(false)}>Cancel</Button>
            <Button type="submit">Execute Transfer</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
