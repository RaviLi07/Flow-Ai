"use client";

import * as React from "react";
import { apiRequest } from "@/lib/api-client";
import { Role } from "@/lib/contracts/enums";
import { ROLE_LABELS } from "@/lib/contracts/rbac";
import { Panel, PanelHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { DataTable, Td, Th } from "@/components/ui/table";
import { ErrorBanner, LoadingRows } from "@/components/ui/states";

interface Company {
  name: string;
  currency: string;
  taxId: string | null;
  address: string | null;
}

interface UserRow {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  status: string;
}

export default function SettingsPage() {
  const [company, setCompany] = React.useState<Company | null>(null);
  const [users, setUsers] = React.useState<UserRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [savedMsg, setSavedMsg] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    try {
      const [comp, userRows] = await Promise.all([
        apiRequest<Company>("/api/v1/settings/company"),
        apiRequest<UserRow[]>("/api/v1/users"),
      ]);
      setCompany(comp);
      setUsers(userRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load settings");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  async function saveCompany(e: React.FormEvent) {
    e.preventDefault();
    if (!company) return;
    setError(null);
    setSavedMsg(null);
    try {
      await apiRequest("/api/v1/settings/company", {
        method: "PATCH",
        body: JSON.stringify({
          name: company.name,
          currency: company.currency,
          taxId: company.taxId || "",
          address: company.address || "",
        }),
      });
      setSavedMsg("Organization settings updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings");
    }
  }

  async function changeRole(userId: string, role: Role) {
    try {
      await apiRequest(`/api/v1/users/${userId}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Role update failed");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Organization Settings &amp; Access
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Manage company billing profile and nine-role workspace permissions.
        </p>
      </div>

      <ErrorBanner message={error} />
      {savedMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          {savedMsg}
        </div>
      )}

      {loading ? (
        <Panel><LoadingRows /></Panel>
      ) : (
        <>
          {company && (
            <Panel>
              <PanelHeader title="Company Profile" />
              <form onSubmit={saveCompany} className="grid gap-4 p-5 sm:grid-cols-2">
                <Input
                  label="Legal Entity Name"
                  value={company.name}
                  onChange={(e) => setCompany({ ...company, name: e.target.value })}
                  required
                />
                <Input
                  label="Base Currency (ISO-4217)"
                  value={company.currency}
                  onChange={(e) => setCompany({ ...company, currency: e.target.value })}
                  maxLength={3}
                  required
                />
                <Input
                  label="Tax ID / EIN"
                  value={company.taxId || ""}
                  onChange={(e) => setCompany({ ...company, taxId: e.target.value })}
                />
                <Input
                  label="Headquarters Address"
                  value={company.address || ""}
                  onChange={(e) => setCompany({ ...company, address: e.target.value })}
                />
                <div className="sm:col-span-2 flex justify-end">
                  <Button type="submit">Save Organization Settings</Button>
                </div>
              </form>
            </Panel>
          )}

          <Panel>
            <PanelHeader title={`Workspace Members (${users.length})`} />
            <DataTable>
              <thead>
                <tr>
                  <Th>Name</Th>
                  <Th>Email</Th>
                  <Th>Role</Th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <Td className="font-medium">{u.fullName}</Td>
                    <Td>{u.email}</Td>
                    <Td>
                      <Select
                        value={u.role}
                        onChange={(e) => changeRole(u.id, e.target.value as Role)}
                        className="max-w-xs"
                      >
                        {Object.values(Role).map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </option>
                        ))}
                      </Select>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </Panel>
        </>
      )}
    </div>
  );
}
