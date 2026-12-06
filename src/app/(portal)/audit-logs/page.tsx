"use client";

import * as React from "react";
import { apiRequest } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";
import { Panel, PanelHeader } from "@/components/ui/card";
import { DataTable, Td, Th } from "@/components/ui/table";
import { ErrorBanner, LoadingRows } from "@/components/ui/states";

interface AuditRow {
  id: string;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  createdAt: string;
}

export default function AuditLogsPage() {
  const [rows, setRows] = React.useState<AuditRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    apiRequest<AuditRow[]>("/api/v1/audit-logs")
      .then(setRows)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load audit logs"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Audit Trail
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Immutable tenant-scoped record of authentication, approvals, goods receipts, and finance actions.
        </p>
      </div>

      <ErrorBanner message={error} />

      <Panel>
        <PanelHeader title={`Recent Events (${rows.length})`} />
        {loading ? (
          <LoadingRows />
        ) : (
          <DataTable>
            <thead>
              <tr>
                <Th>Timestamp</Th>
                <Th>Actor</Th>
                <Th>Action</Th>
                <Th>Entity</Th>
                <Th>Reference ID</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((log) => (
                <tr key={log.id}>
                  <Td mono>{formatDateTime(log.createdAt)}</Td>
                  <Td>{log.actorEmail || "system"}</Td>
                  <Td mono>{log.action}</Td>
                  <Td>{log.entityType}</Td>
                  <Td mono>{log.entityId || "—"}</Td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </Panel>
    </div>
  );
}
