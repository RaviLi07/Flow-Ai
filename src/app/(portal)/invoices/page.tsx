"use client";

import * as React from "react";
import { apiRequest } from "@/lib/api-client";
import { formatCurrency } from "@/lib/format";
import { Panel, PanelHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { DataTable, Td, Th } from "@/components/ui/table";
import { StatusText } from "@/components/ui/badge";
import { ErrorBanner, LoadingRows } from "@/components/ui/states";

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  poNumber: string;
  supplierName: string;
  invoiceDate: string;
  dueDate: string;
  totalAmount: string;
  status: string;
  matchResult: string;
  matchNotes: string | null;
  erpReference: string | null;
}

export default function InvoicesPage() {
  const [rows, setRows] = React.useState<InvoiceRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [ocrOpen, setOcrOpen] = React.useState(false);
  const [rawText, setRawText] = React.useState(
    "Invoice No: INV-OCR-2026\nPO Number: PO-2026-0001\nDate: 2026-12-05\nDue Date: 2027-01-04\n- Siemens S7-1500 PLC Controller 10 x $1850.00\nSubtotal: $18,500.00\nTax: $0.00\nTotal Due: $18,500.00"
  );
  const [ocrResult, setOcrResult] = React.useState<Record<string, unknown> | null>(null);

  const loadData = React.useCallback(async () => {
    setError(null);
    try {
      const data = await apiRequest<InvoiceRow[]>("/api/v1/invoices");
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load invoices");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  async function runAction(id: string, endpoint: string) {
    setError(null);
    try {
      await apiRequest(`/api/v1/invoices/${id}/${endpoint}`, { method: "POST" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invoice action failed");
    }
  }

  async function runOcr(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiRequest<Record<string, unknown>>("/api/v1/invoices/ocr-extract", {
        method: "POST",
        body: JSON.stringify({ rawText }),
      });
      setOcrResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "OCR extraction failed");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Invoices &amp; 3-Way Match
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Extract supplier invoices via OCR, verify PO &amp; GRN tolerances, and post to ERP AP.
          </p>
        </div>
        <Button onClick={() => setOcrOpen(true)}>Extract Invoice (OCR)</Button>
      </div>

      <ErrorBanner message={error} />

      <Panel>
        <PanelHeader title={`Invoices (${rows.length})`} />
        {loading ? (
          <LoadingRows />
        ) : (
          <DataTable>
            <thead>
              <tr>
                <Th>Invoice #</Th>
                <Th>PO #</Th>
                <Th>Supplier</Th>
                <Th align="right">Total</Th>
                <Th>3-Way Match</Th>
                <Th>Status</Th>
                <Th align="right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((inv) => (
                <tr key={inv.id}>
                  <Td mono>
                    <p>{inv.invoiceNumber}</p>
                    {inv.erpReference && (
                      <p className="text-xs text-slate-400">{inv.erpReference}</p>
                    )}
                  </Td>
                  <Td mono>{inv.poNumber}</Td>
                  <Td className="font-medium">{inv.supplierName}</Td>
                  <Td align="right" mono>{formatCurrency(inv.totalAmount)}</Td>
                  <Td>
                    <StatusText status={inv.matchResult} />
                    {inv.matchNotes && (
                      <p className="mt-0.5 max-w-xs truncate text-xs text-slate-500">
                        {inv.matchNotes}
                      </p>
                    )}
                  </Td>
                  <Td><StatusText status={inv.status} /></Td>
                  <Td align="right">
                    <div className="inline-flex items-center gap-2">
                      <Button size="sm" variant="secondary" onClick={() => runAction(inv.id, "match")}>
                        Run Match
                      </Button>
                      {(inv.status === "MATCHED" || inv.status === "DRAFT") && (
                        <Button size="sm" onClick={() => runAction(inv.id, "approve")}>
                          Approve
                        </Button>
                      )}
                      {inv.status === "APPROVED" && (
                        <Button size="sm" onClick={() => runAction(inv.id, "erp-handoff")}>
                          ERP Handoff
                        </Button>
                      )}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </Panel>

      <Modal open={ocrOpen} onClose={() => setOcrOpen(false)} title="Invoice OCR Extractor">
        <form onSubmit={runOcr} className="space-y-4">
          <Textarea
            label="Paste raw invoice text or OCR output"
            rows={6}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOcrOpen(false)}>Close</Button>
            <Button type="submit">Parse Fields</Button>
          </div>
        </form>
        {ocrResult && (
          <pre className="mt-4 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
            {JSON.stringify(ocrResult, null, 2)}
          </pre>
        )}
      </Modal>
    </div>
  );
}
