"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SessionUser } from "@/lib/contracts/api";
import { apiRequest } from "@/lib/api-client";
import { useAuth } from "@/components/layout/AuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorBanner } from "@/components/ui/states";

export default function LoginPage() {
  const router = useRouter();
  const { setAuthenticated } = useAuth();
  const [needsBootstrap, setNeedsBootstrap] = React.useState(false);
  const [workspaceName, setWorkspaceName] = React.useState("Meridian Industrial Manufacturing");
  const [checking, setChecking] = React.useState(true);

  const [fullName, setFullName] = React.useState("Alex Morgan");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    apiRequest<{ needsAdminBootstrap: boolean; defaultWorkspaceName: string }>(
      "/api/v1/auth/status"
    )
      .then((res) => {
        setNeedsBootstrap(res.needsAdminBootstrap);
        setWorkspaceName(res.defaultWorkspaceName);
        if (res.needsAdminBootstrap) {
          setEmail("admin@meridian.example");
        }
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const endpoint = needsBootstrap ? "/api/v1/auth/bootstrap" : "/api/v1/auth/login";
      const payload = needsBootstrap
        ? { fullName, email, password }
        : { email, password };
      const data = await apiRequest<{ user: SessionUser; token: string }>(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setAuthenticated(data.user, data.token);
      router.replace("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6">
          <Link
            href="/"
            className="text-sm font-bold tracking-tight text-indigo-700 dark:text-indigo-400"
          >
            ProcureFlow AI
          </Link>
          <h1 className="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-100">
            {needsBootstrap ? "Claim Workspace Administrator" : "Sign in to your workspace"}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {needsBootstrap
              ? `Set your initial Super Admin password for ${workspaceName}. This one-time setup locks automatically once claimed.`
              : "Enter your work email and password to access ProcureFlow AI."}
          </p>
        </div>

        {checking ? (
          <p className="py-6 text-center text-xs text-slate-500">Checking workspace status...</p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <ErrorBanner message={error} />

            {needsBootstrap && (
              <Input
                id="fullName"
                label="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            )}

            <Input
              id="email"
              type="email"
              label="Work Email"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <Input
              id="password"
              type="password"
              label={needsBootstrap ? "Create Admin Password (min 8 chars)" : "Password"}
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={needsBootstrap ? 8 : 1}
              required
            />

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting
                ? "Please wait..."
                : needsBootstrap
                  ? "Claim Admin & Enter Workspace"
                  : "Sign In"}
            </Button>
          </form>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <Link href="/register" className="font-medium text-indigo-700 hover:underline dark:text-indigo-400">
            Create an account
          </Link>
          <Link href="/reset-password" className="hover:text-slate-900 dark:hover:text-slate-200">
            Forgot password?
          </Link>
        </div>
      </div>
    </div>
  );
}
