"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/components/layout/AuthProvider";

const CAPABILITIES = [
  {
    index: "01",
    title: "Requisitions & Multi-Step Approvals",
    summary:
      "Validate department budgets automatically on submit and route spend thresholds through role-based approval chains.",
  },
  {
    index: "02",
    title: "RFQs, Weighted Scoring & Purchase Orders",
    summary:
      "Publish RFQs to verified vendors, compare quotations across price, delivery, and quality, and issue PDF purchase orders.",
  },
  {
    index: "03",
    title: "Warehouse Inventory & Goods Receipts",
    summary:
      "Post GRNs directly into multi-warehouse stock ledgers, execute transfers, and act on low-stock reorder alerts.",
  },
  {
    index: "04",
    title: "Invoice OCR, 3-Way Match & Analytics",
    summary:
      "Parse supplier invoices, reconcile PO and GRN tolerances, hand off to ERP AP, and export Excel or PDF reports.",
  },
];

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <Link
            href="/"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100"
          >
            ProcureFlow AI
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
            <a href="#capabilities" className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <Link href="/login" className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0">
              Sign In
            </Link>
            <Link href="/register" className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0">
              Create Workspace
            </Link>
          </nav>

          <div className="shrink-0">
            <Link
              href="/login"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-700 px-4 text-sm font-medium text-white hover:bg-indigo-800 whitespace-nowrap shrink-0 transition-colors"
            >
              Open Workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16">
        <section className="max-w-3xl">
          <p className="text-xs font-medium text-indigo-700 dark:text-indigo-400">
            Enterprise Procurement &amp; Inventory Platform
          </p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-900 text-balance sm:text-5xl dark:text-slate-50">
            From purchase requisition to three-way invoice match in one governed ledger
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-400">
            Control multi-department budgets, evaluate competitive supplier bids, track warehouse
            stock movements, and audit every procurement decision with nine-role access control.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/login"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-700 px-5 text-sm font-medium text-white hover:bg-indigo-800 whitespace-nowrap transition-colors"
            >
              Sign In or Claim Admin Workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/register"
              className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-5 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              Register New Organization
            </Link>
          </div>
        </section>

        <section id="capabilities" className="mt-16 border-t border-slate-200 pt-12 dark:border-slate-800">
          <div className="grid gap-8 sm:grid-cols-2">
            {CAPABILITIES.map((cap) => (
              <div
                key={cap.index}
                className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="font-mono text-xs text-slate-400 dark:text-slate-500">
                  {cap.index}.
                </p>
                <h2 className="mt-2 text-base font-semibold text-slate-900 dark:text-slate-100">
                  {cap.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {cap.summary}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
