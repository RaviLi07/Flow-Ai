"use client";

import * as React from "react";
import { apiRequest } from "@/lib/api-client";
import { Panel, PanelHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorBanner } from "@/components/ui/states";

interface CopilotReply {
  answer: string;
  intent: string;
  highlights: Array<{ label: string; value: string }>;
  recommendations: string[];
}

const SUGGESTED_PROMPTS = [
  "Which SKUs have triggered reorder alerts?",
  "Summarize department budget utilization",
  "List all pending approvals blocking procurement",
  "Are there any 3-way invoice match discrepancies?",
];

export default function CopilotPage() {
  const [prompt, setPrompt] = React.useState("");
  const [history, setHistory] = React.useState<Array<{ q: string; res: CopilotReply }>>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function ask(question: string) {
    if (!question.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<CopilotReply>("/api/v1/copilot/query", {
        method: "POST",
        body: JSON.stringify({ prompt: question }),
      });
      setHistory((prev) => [{ q: question, res }, ...prev]);
      setPrompt("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Query failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Procurement Copilot
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Query live tenant budgets, pending approvals, reorder points, and invoice match exceptions.
        </p>
      </div>

      <ErrorBanner message={error} />

      <Panel>
        <PanelHeader title="Ask a Procurement Question" />
        <div className="p-5 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(prompt);
            }}
            className="flex gap-2"
          >
            <div className="flex-1">
              <Input
                placeholder="Ask about budgets, low stock, pending approvals, or invoice discrepancies..."
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={loading}>
              {loading ? "Analyzing..." : "Ask"}
            </Button>
          </form>

          <div className="flex flex-wrap gap-2">
            {SUGGESTED_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => ask(q)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </Panel>

      <div className="space-y-4">
        {history.map((entry, idx) => (
          <Panel key={idx}>
            <div className="p-5 space-y-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Query · {entry.q}
              </p>
              <p className="text-sm leading-relaxed text-slate-900 dark:text-slate-100">
                {entry.res.answer}
              </p>
              {entry.res.highlights.length > 0 && (
                <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4 dark:border-slate-800">
                  {entry.res.highlights.map((h) => (
                    <div key={h.label}>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{h.label}</p>
                      <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {h.value}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              {entry.res.recommendations.length > 0 && (
                <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Recommended Actions
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-700 dark:text-slate-300">
                    {entry.res.recommendations.map((rec, i) => (
                      <li key={i}>{rec}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
