"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Role } from "@/lib/contracts/enums";
import { ROLE_LABELS } from "@/lib/contracts/rbac";
import { SessionUser } from "@/lib/contracts/api";
import { apiRequest } from "@/lib/api-client";
import { useAuth } from "@/components/layout/AuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ErrorBanner } from "@/components/ui/states";

const SELF_REGISTER_ROLES: Role[] = [
  Role.PROCUREMENT_MANAGER,
  Role.BUYER,
  Role.REQUESTER,
  Role.APPROVER,
  Role.WAREHOUSE_MANAGER,
  Role.FINANCE_CONTROLLER,
  Role.SUPPLIER,
];

export default function RegisterPage() {
  const router = useRouter();
  const { setAuthenticated } = useAuth();
  const [mode, setMode] = React.useState<"join" | "new">("join");
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [companyName, setCompanyName] = React.useState("");
  const [role, setRole] = React.useState<Role>(Role.PROCUREMENT_MANAGER);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const data = await apiRequest<{ user: SessionUser; token: string }>(
        "/api/v1/auth/register",
        {
          method: "POST",
          body: JSON.stringify({
            fullName,
            email,
            password,
            role,
            joinDefaultWorkspace: mode === "join",
            ...(mode === "new" ? { companyName } : {}),
          }),
        }
      );
      setAuthenticated(data.user, data.token);
      router.replace("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-5">
          <Link href="/" className="text-sm font-bold text-indigo-700 dark:text-indigo-400">
            ProcureFlow AI
          </Link>
          <h1 className="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-100">
            Create an account
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Join the seeded Meridian Industrial workspace or provision a separate isolated tenant.
          </p>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setMode("join")}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              mode === "join"
                ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            Join Demo Tenant
          </button>
          <button
            type="button"
            onClick={() => setMode("new")}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              mode === "new"
                ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            New Organization
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <ErrorBanner message={error} />

          <Input
            id="reg-name"
            label="Full Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
          <Input
            id="reg-email"
            type="email"
            label="Work Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Input
            id="reg-password"
            type="password"
            label="Password (min 8 characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
          />

          {mode === "new" ? (
            <Input
              id="reg-company"
              label="Organization Name"
              placeholder="Acme Aerospace Inc."
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              required
            />
          ) : (
            <Select
              id="reg-role"
              label="Workspace Role"
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
            >
              {SELF_REGISTER_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </Select>
          )}

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? "Creating account..." : "Create Account"}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-indigo-700 hover:underline dark:text-indigo-400">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
