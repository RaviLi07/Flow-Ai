"use client";

import * as React from "react";
import { apiRequest } from "@/lib/api-client";
import { formatCurrency } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/contracts/rbac";
import { Role } from "@/lib/contracts/enums";
import { Panel, PanelHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DataTable, Td, Th } from "@/components/ui/table";
import { StatusText } from "@/components/ui/badge";
import { EmptyState, ErrorBanner, LoadingRows } from "@/components/ui/states";

interface InboxStep {
  id: string;
  entityType: string;
  entityId: string;
  stepOrder: number;
  requiredRole: Role;
  documentNumber: string;
  title: string;
  totalAmount: string;
  priority: string;
}

interface WorkflowRule {
  id: string;
  name: string;
  minAmount: string;
  maxAmount: string | null;
  approverRoles: Role[];
}

export default function ApprovalsPage() {
  const [inbox, setInbox] = React.useState<InboxStep[]>([]);
  const [workflows, setWorkflows] = React.useState<WorkflowRule[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setError(null);
    try {
      const [items, wfs] = await Promise.all([
        apiRequest<InboxStep[]>("/api/v1/approvals/inbox"),
        apiRequest<WorkflowRule[]>("/api/v1/approvals/workflows"),
      ]);
      setInbox(items);
      setWorkflows(wfs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load approvals");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  async function decide(stepId: string, decision: "APPROVED" | "REJECTED") {
    setBusyId(stepId);
    setError(null);
    try {
      await apiRequest(`/api/v1/approvals/${stepId}/decide`, {
        method: "POST",
        body: JSON.stringify({
          decision,
          comment: decision === "APPROVED" ? "Approved via ProcureFlow inbox" : "Returned for revision",
        }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Decision failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Approvals Inbox
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Review pending multi-step spend approvals and active workflow threshold rules.
        </p>
      </div>

      <ErrorBanner message={error} />

      <Panel>
        <PanelHeader title={`Pending Decisions (${inbox.length})`} />
        {loading ? (
          <LoadingRows />
        ) : inbox.length === 0 ? (
          <EmptyState
            title="Approval queue is clear"
            description="No pending requisition steps require your decision right now."
          />
        ) : (
          <DataTable>
            <thead>
              <tr>
                <Th>Document</Th>
                <Th>Title</Th>
                <Th>Step / Role</Th>
                <Th>Priority</Th>
                <Th align="right">Amount</Th>
                <Th align="right">Decision</Th>
              </tr>
            </thead>
            <tbody>
              {inbox.map((step) => (
                <tr key={step.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <Td mono>{step.documentNumber}</Td>
                  <Td className="font-medium">{step.title}</Td>
                  <Td>
                    <span className="font-mono text-xs text-slate-500">Step {step.stepOrder}</span>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span>{ROLE_LABELS[step.requiredRole] || step.requiredRole}</span>
                  </Td>
                  <Td><StatusText status={step.priority} /></Td>
                  <Td align="right" mono>{formatCurrency(step.totalAmount)}</Td>
                  <Td align="right">
                    <div className="inline-flex items-center gap-2">
                      <Button
                        size="sm"
                        disabled={busyId === step.id}
                        onClick={() => decide(step.id, "APPROVED")}
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busyId === step.id}
                        onClick={() => decide(step.id, "REJECTED")}
                      >
                        Reject
                      </Button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </Panel>

      <Panel>
        <PanelHeader
          title="Configured Approval Workflows"
          description="Spend thresholds determining required approval sign-offs"
        />
        <DataTable>
          <thead>
            <tr>
              <Th>Workflow Rule</Th>
              <Th align="right">Min Amount</Th>
              <Th align="right">Max Amount</Th>
              <Th>Approver Chain</Th>
            </tr>
          </thead>
          <tbody>
            {workflows.map((wf) => (
              <tr key={wf.id}>
                <Td className="font-medium">{wf.name}</Td>
                <Td align="right" mono>{formatCurrency(wf.minAmount)}</Td>
                <Td align="right" mono>{wf.maxAmount ? formatCurrency(wf.maxAmount) : "Unlimited"}</Td>
                <Td>{wf.approverRoles.map((r) => ROLE_LABELS[r] || r).join(" → ")}</Td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      </Panel>
    </div>
  );
}
