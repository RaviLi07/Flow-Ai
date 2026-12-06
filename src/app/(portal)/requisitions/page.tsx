"use client";

import * as React from "react";
import { apiRequest } from "@/lib/api-client";
import { formatCurrency, formatDate } from "@/lib/format";
import { Panel, PanelHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import { DataTable, Td, Th } from "@/components/ui/table";
import { StatusText } from "@/components/ui/badge";
import { EmptyState, ErrorBanner, LoadingRows } from "@/components/ui/states";

interface RequisitionRow {
  id: string;
  prNumber: string;
  title: string;
  departmentId: string;
  priority: string;
  neededBy: string | null;
  status: string;
  totalAmount: string;
  createdAt: string;
  items: Array<{ id: string; description: string; quantity: string; estimatedUnitPrice: string; lineTotal: string }>;
}

interface Department {
  id: string;
  name: string;
  code: string;
}

interface Product {
  id: string;
  sku: string;
  name: string;
  unit: string;
  standardPrice: string;
}

export default function RequisitionsPage() {
  const [rows, setRows] = React.useState<RequisitionRow[]>([]);
  const [departments, setDepartments] = React.useState<Department[]>([]);
  const [products, setProducts] = React.useState<Product[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState("ALL");
  const [modalOpen, setModalOpen] = React.useState(false);

  const [title, setTitle] = React.useState("");
  const [justification, setJustification] = React.useState("");
  const [departmentId, setDepartmentId] = React.useState("");
  const [priority, setPriority] = React.useState("MEDIUM");
  const [productId, setProductId] = React.useState("");
  const [itemDesc, setItemDesc] = React.useState("");
  const [qty, setQty] = React.useState("5");
  const [unitPrice, setUnitPrice] = React.useState("500");
  const [saving, setSaving] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setError(null);
    try {
      const [prs, depts, prods] = await Promise.all([
        apiRequest<RequisitionRow[]>("/api/v1/requisitions"),
        apiRequest<Department[]>("/api/v1/departments"),
        apiRequest<Product[]>("/api/v1/products"),
      ]);
      setRows(prs);
      setDepartments(depts);
      setProducts(prods);
      if (depts[0] && !departmentId) setDepartmentId(depts[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load requisitions");
    } finally {
      setLoading(false);
    }
  }, [departmentId]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const chosenProduct = products.find((p) => p.id === productId);
      await apiRequest("/api/v1/requisitions", {
        method: "POST",
        body: JSON.stringify({
          title,
          justification,
          departmentId,
          priority,
          items: [
            {
              productId: chosenProduct?.id || null,
              description: itemDesc || chosenProduct?.name || "Procurement item",
              quantity: Number(qty),
              unit: chosenProduct?.unit || "EA",
              estimatedUnitPrice: Number(unitPrice),
            },
          ],
        }),
      });
      setModalOpen(false);
      setTitle("");
      setJustification("");
      setItemDesc("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create requisition");
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitPr(id: string) {
    setError(null);
    try {
      await apiRequest(`/api/v1/requisitions/${id}/submit`, { method: "POST" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit requisition");
    }
  }

  const deptMap = new Map(departments.map((d) => [d.id, d.name]));
  const filtered =
    filter === "ALL" ? rows : rows.filter((r) => r.status === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Purchase Requisitions
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Raise spend requests, validate budget availability, and trigger multi-step approvals.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>Create Requisition</Button>
      </div>

      <ErrorBanner message={error} />

      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit dark:bg-slate-900">
        {["ALL", "DRAFT", "IN_APPROVAL", "APPROVED", "REJECTED"].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
              filter === st
                ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
            }`}
          >
            {st === "ALL" ? "All" : st.replace("_", " ")}
          </button>
        ))}
      </div>

      <Panel>
        <PanelHeader title={`Requisitions (${filtered.length})`} />
        {loading ? (
          <LoadingRows />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No requisitions found"
            description="Create your first purchase requisition to route for department budget approval."
            action={<Button onClick={() => setModalOpen(true)}>Create Requisition</Button>}
          />
        ) : (
          <DataTable>
            <thead>
              <tr>
                <Th>PR Number</Th>
                <Th>Title</Th>
                <Th>Department</Th>
                <Th>Priority</Th>
                <Th>Status</Th>
                <Th align="right">Total</Th>
                <Th>Created</Th>
                <Th align="right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((pr) => (
                <tr key={pr.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <Td mono>{pr.prNumber}</Td>
                  <Td>
                    <p className="font-medium text-slate-900 dark:text-slate-100">{pr.title}</p>
                    <p className="text-xs text-slate-500">{pr.items.length} line item(s)</p>
                  </Td>
                  <Td>{deptMap.get(pr.departmentId) || pr.departmentId}</Td>
                  <Td><StatusText status={pr.priority} /></Td>
                  <Td><StatusText status={pr.status} /></Td>
                  <Td align="right" mono>{formatCurrency(pr.totalAmount)}</Td>
                  <Td mono>{formatDate(pr.createdAt)}</Td>
                  <Td align="right">
                    {(pr.status === "DRAFT" || pr.status === "REJECTED") && (
                      <Button size="sm" onClick={() => handleSubmitPr(pr.id)}>
                        Submit for Approval
                      </Button>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </Panel>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New Purchase Requisition"
        description="Line totals are calculated with exact decimal precision and checked against department budget."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            id="pr-title"
            label="Requisition Title"
            placeholder="Q1 Robotics Sensor Replenishment"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              id="pr-dept"
              label="Department"
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </Select>
            <Select
              id="pr-priority"
              label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </Select>
          </div>
          <Select
            id="pr-product"
            label="Catalog SKU (optional)"
            value={productId}
            onChange={(e) => {
              setProductId(e.target.value);
              const prod = products.find((p) => p.id === e.target.value);
              if (prod) {
                setItemDesc(prod.name);
                setUnitPrice(prod.standardPrice);
              }
            }}
          >
            <option value="">Custom item</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.sku} — {p.name} (${p.standardPrice})
              </option>
            ))}
          </Select>
          <Input
            id="pr-item"
            label="Item Description"
            value={itemDesc}
            onChange={(e) => setItemDesc(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              id="pr-qty"
              type="number"
              min="1"
              step="1"
              label="Quantity"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              required
            />
            <Input
              id="pr-price"
              type="number"
              min="0"
              step="0.01"
              label="Estimated Unit Price (USD)"
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
              required
            />
          </div>
          <Textarea
            id="pr-just"
            label="Business Justification"
            rows={2}
            value={justification}
            onChange={(e) => setJustification(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Draft PR"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
