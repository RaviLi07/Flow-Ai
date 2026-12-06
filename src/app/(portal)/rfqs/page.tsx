"use client";

import * as React from "react";
import { apiRequest } from "@/lib/api-client";
import { formatCurrency } from "@/lib/format";
import { Panel, PanelHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import { DataTable, Td, Th } from "@/components/ui/table";
import { StatusText } from "@/components/ui/badge";
import { ErrorBanner, LoadingRows } from "@/components/ui/states";

interface RfqRow {
  id: string;
  rfqNumber: string;
  title: string;
  deadline: string | null;
  status: string;
  quotationCount: number;
  items: Array<{ id: string; description: string; quantity: string; unit: string; targetUnitPrice: string }>;
}

interface ComparisonData {
  rfq: RfqRow;
  rankings: Array<{
    quotationId: string;
    quoteNumber: string;
    supplierName: string;
    totalAmount: string;
    deliveryDays: number;
    supplierRating: number;
    priceScore: number;
    deliveryScore: number;
    qualityScore: number;
    weightedScore: number;
    recommended: boolean;
  }>;
}

interface Supplier {
  id: string;
  name: string;
}

export default function RfqsPage() {
  const [rfqs, setRfqs] = React.useState<RfqRow[]>([]);
  const [suppliers, setSuppliers] = React.useState<Supplier[]>([]);
  const [comparison, setComparison] = React.useState<ComparisonData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [quoteRfq, setQuoteRfq] = React.useState<RfqRow | null>(null);

  const [title, setTitle] = React.useState("");
  const [itemDesc, setItemDesc] = React.useState("");
  const [qty, setQty] = React.useState("10");
  const [targetPrice, setTargetPrice] = React.useState("1200");

  const [quoteSupplierId, setQuoteSupplierId] = React.useState("");
  const [quoteUnitPrice, setQuoteUnitPrice] = React.useState("1150");
  const [quoteDays, setQuoteDays] = React.useState("7");

  const loadData = React.useCallback(async () => {
    setError(null);
    try {
      const [rfqRows, supRows] = await Promise.all([
        apiRequest<RfqRow[]>("/api/v1/rfqs"),
        apiRequest<Supplier[]>("/api/v1/suppliers"),
      ]);
      setRfqs(rfqRows);
      setSuppliers(supRows);
      if (supRows[0] && !quoteSupplierId) setQuoteSupplierId(supRows[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load RFQs");
    } finally {
      setLoading(false);
    }
  }, [quoteSupplierId]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreateRfq(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiRequest("/api/v1/rfqs", {
        method: "POST",
        body: JSON.stringify({
          title,
          supplierIds: suppliers.slice(0, 2).map((s) => s.id),
          items: [
            {
              description: itemDesc,
              quantity: Number(qty),
              unit: "EA",
              targetUnitPrice: Number(targetPrice),
            },
          ],
        }),
      });
      setCreateOpen(false);
      setTitle("");
      setItemDesc("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create RFQ");
    }
  }

  async function publishRfq(id: string) {
    try {
      await apiRequest(`/api/v1/rfqs/${id}/publish`, { method: "POST" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publish failed");
    }
  }

  async function openComparison(id: string) {
    try {
      const data = await apiRequest<ComparisonData>(`/api/v1/rfqs/${id}/comparison`);
      setComparison(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load comparison");
    }
  }

  async function handleSubmitQuote(e: React.FormEvent) {
    e.preventDefault();
    if (!quoteRfq) return;
    const baseItem = quoteRfq.items[0];
    try {
      await apiRequest(`/api/v1/rfqs/${quoteRfq.id}/quotations`, {
        method: "POST",
        body: JSON.stringify({
          supplierId: quoteSupplierId,
          deliveryDays: Number(quoteDays),
          items: [
            {
              rfqItemId: baseItem?.id || null,
              description: baseItem?.description || quoteRfq.title,
              quantity: Number(baseItem?.quantity || 1),
              unitPrice: Number(quoteUnitPrice),
            },
          ],
        }),
      });
      setQuoteRfq(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit quotation");
    }
  }

  async function handleAward(rfqId: string, quotationId: string) {
    try {
      await apiRequest(`/api/v1/rfqs/${rfqId}/award`, {
        method: "POST",
        body: JSON.stringify({ quotationId }),
      });
      setComparison(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Award failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Requests for Quotation
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Publish RFQs, collect supplier bids, compare weighted scores, and convert awards to POs.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>Create RFQ</Button>
      </div>

      <ErrorBanner message={error} />

      <Panel>
        <PanelHeader title={`RFQs (${rfqs.length})`} />
        {loading ? (
          <LoadingRows />
        ) : (
          <DataTable>
            <thead>
              <tr>
                <Th>RFQ Number</Th>
                <Th>Title</Th>
                <Th>Status</Th>
                <Th align="right">Bids</Th>
                <Th align="right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {rfqs.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <Td mono>{r.rfqNumber}</Td>
                  <Td className="font-medium">{r.title}</Td>
                  <Td><StatusText status={r.status} /></Td>
                  <Td align="right" mono>{r.quotationCount}</Td>
                  <Td align="right">
                    <div className="inline-flex items-center gap-2">
                      {r.status === "DRAFT" && (
                        <Button size="sm" onClick={() => publishRfq(r.id)}>Publish</Button>
                      )}
                      {r.status === "PUBLISHED" && (
                        <Button size="sm" variant="secondary" onClick={() => setQuoteRfq(r)}>
                          Record Bid
                        </Button>
                      )}
                      <Button size="sm" variant="secondary" onClick={() => openComparison(r.id)}>
                        Compare Bids
                      </Button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </Panel>

      {comparison && (
        <Panel>
          <PanelHeader
            title={`Weighted Comparison — ${comparison.rfq.rfqNumber}`}
            description="Weights: Price 55% · Delivery Lead Time 25% · Supplier Rating 20%"
            action={
              <Button size="sm" variant="ghost" onClick={() => setComparison(null)}>
                Dismiss
              </Button>
            }
          />
          <DataTable>
            <thead>
              <tr>
                <Th>Quote</Th>
                <Th>Supplier</Th>
                <Th align="right">Total</Th>
                <Th align="right">Lead Time</Th>
                <Th align="right">Price Score</Th>
                <Th align="right">Weighted</Th>
                <Th align="right">Action</Th>
              </tr>
            </thead>
            <tbody>
              {comparison.rankings.map((row) => (
                <tr key={row.quotationId}>
                  <Td mono>{row.quoteNumber}</Td>
                  <Td>
                    <span className="font-medium">{row.supplierName}</span>
                    {row.recommended && (
                      <span className="ml-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        · Top Ranked
                      </span>
                    )}
                  </Td>
                  <Td align="right" mono>{formatCurrency(row.totalAmount)}</Td>
                  <Td align="right" mono>{row.deliveryDays}d</Td>
                  <Td align="right" mono>{row.priceScore}</Td>
                  <Td align="right" mono className="font-semibold">{row.weightedScore}</Td>
                  <Td align="right">
                    {comparison.rfq.status !== "AWARDED" && (
                      <Button size="sm" onClick={() => handleAward(comparison.rfq.id, row.quotationId)}>
                        Award &amp; Create PO
                      </Button>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        </Panel>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create RFQ">
        <form onSubmit={handleCreateRfq} className="space-y-4">
          <Input label="RFQ Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <Input label="Line Item Description" value={itemDesc} onChange={(e) => setItemDesc(e.target.value)} required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Quantity" type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} required />
            <Input label="Target Unit Price (USD)" type="number" min="0" value={targetPrice} onChange={(e) => setTargetPrice(e.target.value)} required />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Create Draft RFQ</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(quoteRfq)} onClose={() => setQuoteRfq(null)} title={`Record Supplier Bid — ${quoteRfq?.rfqNumber || ""}`}>
        <form onSubmit={handleSubmitQuote} className="space-y-4">
          <Select label="Supplier" value={quoteSupplierId} onChange={(e) => setQuoteSupplierId(e.target.value)}>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Quoted Unit Price (USD)" type="number" min="0" step="0.01" value={quoteUnitPrice} onChange={(e) => setQuoteUnitPrice(e.target.value)} required />
            <Input label="Delivery Lead Time (days)" type="number" min="1" value={quoteDays} onChange={(e) => setQuoteDays(e.target.value)} required />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setQuoteRfq(null)}>Cancel</Button>
            <Button type="submit">Submit Quotation</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
