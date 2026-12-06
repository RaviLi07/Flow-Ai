"use client";

import * as React from "react";
import { apiRequest } from "@/lib/api-client";
import { Panel, PanelHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { DataTable, Td, Th } from "@/components/ui/table";
import { StatusText } from "@/components/ui/badge";
import { EmptyState, ErrorBanner, LoadingRows } from "@/components/ui/states";

interface SupplierRow {
  id: string;
  code: string;
  name: string;
  email: string;
  category: string;
  paymentTerms: string;
  rating: string;
  status: string;
  documents: Array<{ id: string; docType: string; fileName: string; verified: boolean }>;
}

export default function SuppliersPage() {
  const [rows, setRows] = React.useState<SupplierRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [open, setOpen] = React.useState(false);

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [category, setCategory] = React.useState("Industrial Electronics");
  const [paymentTerms, setPaymentTerms] = React.useState("NET30");
  const [saving, setSaving] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setError(null);
    try {
      const data = await apiRequest<SupplierRow[]>("/api/v1/suppliers");
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load suppliers");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest("/api/v1/suppliers", {
        method: "POST",
        body: JSON.stringify({ name, email, category, paymentTerms }),
      });
      setOpen(false);
      setName("");
      setEmail("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to onboard supplier");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id: string, status: "VERIFIED" | "SUSPENDED") {
    try {
      await apiRequest(`/api/v1/suppliers/${id}/verify`, {
        method: "POST",
        body: JSON.stringify({ status }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update supplier");
    }
  }

  const filtered = rows.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.code.toLowerCase().includes(search.toLowerCase()) ||
      s.category.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Suppliers
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Onboard vendors, verify compliance documents, and manage commercial terms.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>Onboard Supplier</Button>
      </div>

      <ErrorBanner message={error} />

      <div className="max-w-sm">
        <Input
          placeholder="Search supplier name, code, or category..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <Panel>
        <PanelHeader title={`Vendor Directory (${filtered.length})`} />
        {loading ? (
          <LoadingRows />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No suppliers matched"
            description="Onboard a supplier to invite them to RFQs and issue purchase orders."
          />
        ) : (
          <DataTable>
            <thead>
              <tr>
                <Th>Code</Th>
                <Th>Supplier</Th>
                <Th>Category</Th>
                <Th>Terms</Th>
                <Th align="right">Rating</Th>
                <Th>Compliance</Th>
                <Th>Status</Th>
                <Th align="right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <Td mono>{s.code}</Td>
                  <Td>
                    <p className="font-medium">{s.name}</p>
                    <p className="text-xs text-slate-500">{s.email}</p>
                  </Td>
                  <Td>{s.category}</Td>
                  <Td mono>{s.paymentTerms}</Td>
                  <Td align="right" mono>{s.rating} / 5.0</Td>
                  <Td>{s.documents.length} doc(s)</Td>
                  <Td><StatusText status={s.status} /></Td>
                  <Td align="right">
                    {s.status !== "VERIFIED" ? (
                      <Button size="sm" onClick={() => updateStatus(s.id, "VERIFIED")}>
                        Verify
                      </Button>
                    ) : (
                      <Button size="sm" variant="secondary" onClick={() => updateStatus(s.id, "SUSPENDED")}>
                        Suspend
                      </Button>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </Panel>

      <Modal open={open} onClose={() => setOpen(false)} title="Onboard New Supplier">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input label="Company Name" value={name} onChange={(e) => setName(e.target.value)} required />
          <Input label="Primary Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Category" value={category} onChange={(e) => setCategory(e.target.value)} required />
            <Input label="Payment Terms" value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} required />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save Supplier"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
