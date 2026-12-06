"use client";

import * as React from "react";
import Link from "next/link";
import { apiRequest } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorBanner } from "@/components/ui/states";

export default function ResetPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>("/api/v1/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to process request");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900">
        <Link href="/" className="text-sm font-bold text-indigo-700 dark:text-indigo-400">
          ProcureFlow AI
        </Link>
        <h1 className="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-100">
          Reset your password
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Enter your work email and we will issue a secure reset token.
        </p>

        <form onSubmit={handleRequest} className="mt-5 space-y-4">
          <ErrorBanner message={error} />
          {message && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
              {message}
            </div>
          )}
          <Input
            id="reset-email"
            type="email"
            label="Work Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? "Sending..." : "Request Reset"}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-500">
          <Link href="/login" className="font-medium text-indigo-700 hover:underline dark:text-indigo-400">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
