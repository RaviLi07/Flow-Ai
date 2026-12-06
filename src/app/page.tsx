import {
  FileText,
  ShoppingCart,
  Package,
  Building2,
  CheckSquare,
  BarChart3,
  Receipt,
  Sparkles,
} from "lucide-react";

const MODULES = [
  {
    name: "Requisitions",
    description: "Create, submit, and route purchase requisitions against department budgets.",
    icon: FileText,
  },
  {
    name: "RFQs & Quotations",
    description: "Publish requests for quotation, compare supplier bids, and award contracts.",
    icon: ShoppingCart,
  },
  {
    name: "Purchase Orders",
    description: "Issue, revise, track acknowledgements, and export formal PO documents.",
    icon: Receipt,
  },
  {
    name: "Inventory & GRNs",
    description: "Post goods receipt notes, manage warehouse stock levels, transfers, and reorder alerts.",
    icon: Package,
  },
  {
    name: "Suppliers",
    description: "Onboard, verify compliance documents, and collaborate through the supplier portal.",
    icon: Building2,
  },
  {
    name: "Approvals",
    description: "Multi-step approval workflows with role-based access control and audit trails.",
    icon: CheckSquare,
  },
  {
    name: "Analytics & Exports",
    description: "Monitor spend, supplier performance, and generate Excel or PDF reports.",
    icon: BarChart3,
  },
  {
    name: "Procurement Copilot",
    description: "Query procurement records, budgets, and three-way invoice matches in natural language.",
    icon: Sparkles,
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-sm font-semibold text-white">
              PF
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-slate-900">
                ProcureFlow AI
              </p>
              <p className="text-xs text-slate-500">
                Enterprise Procurement &amp; Inventory Platform
              </p>
            </div>
          </div>
          <span className="text-xs font-medium text-slate-500">
            Next.js 15 App Router
          </span>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-6 py-12">
        <div className="mb-10 max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            ProcureFlow AI Workspace
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            The Next.js application shell is running. Your repository imported root
            configuration files without the original <code className="rounded bg-slate-200/70 px-1.5 py-0.5 text-sm text-slate-800">src/</code> source
            directory—restore your source files or build out any module below to continue.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.name}
                className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
              >
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                  <Icon className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {mod.name}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {mod.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
