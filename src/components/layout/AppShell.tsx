"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  CheckSquare,
  Building2,
  ClipboardList,
  Scale,
  Receipt,
  PackageCheck,
  Boxes,
  FileSpreadsheet,
  BarChart3,
  Bot,
  Store,
  ShieldCheck,
  Settings,
  Globe,
  Sun,
  Moon,
  LogOut,
  Bell,
  Menu,
  X,
} from "lucide-react";
import { hasPermission, Permission, ROLE_LABELS } from "@/lib/contracts/rbac";
import { apiRequest } from "@/lib/api-client";
import { useAuth } from "./AuthProvider";
import { useTheme } from "./ThemeProvider";
import { cn } from "@/components/ui/cn";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: Permission;
  section: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, section: "Overview" },
  { label: "Requisitions", href: "/requisitions", icon: FileText, permission: "requisitions:read", section: "Procurement" },
  { label: "Approvals", href: "/approvals", icon: CheckSquare, permission: "approvals:decide", section: "Procurement" },
  { label: "Suppliers", href: "/suppliers", icon: Building2, permission: "suppliers:read", section: "Procurement" },
  { label: "RFQs", href: "/rfqs", icon: ClipboardList, permission: "rfqs:read", section: "Procurement" },
  { label: "Quotations", href: "/quotations", icon: Scale, permission: "rfqs:read", section: "Procurement" },
  { label: "Purchase Orders", href: "/purchase-orders", icon: Receipt, permission: "po:read", section: "Procurement" },
  { label: "Goods Receipts", href: "/grns", icon: PackageCheck, permission: "inventory:read", section: "Operations" },
  { label: "Inventory", href: "/inventory", icon: Boxes, permission: "inventory:read", section: "Operations" },
  { label: "Invoices & Match", href: "/invoices", icon: FileSpreadsheet, permission: "invoices:read", section: "Finance" },
  { label: "Analytics", href: "/analytics", icon: BarChart3, permission: "analytics:read", section: "Intelligence" },
  { label: "Procurement Copilot", href: "/copilot", icon: Bot, permission: "copilot:query", section: "Intelligence" },
  { label: "Supplier Portal", href: "/supplier-portal", icon: Store, permission: "po:read", section: "External" },
  { label: "Audit Logs", href: "/audit-logs", icon: ShieldCheck, permission: "audit:read", section: "Governance" },
  { label: "Settings", href: "/settings", icon: Settings, permission: "settings:manage", section: "Governance" },
  { label: "Platform Admin", href: "/platform", icon: Globe, permission: "platform:manage", section: "Governance" },
];

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  category: string;
  isRead: boolean;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [notifOpen, setNotifOpen] = React.useState(false);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);

  React.useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  const loadNotifications = React.useCallback(async () => {
    if (!user) return;
    try {
      const items = await apiRequest<NotificationItem[]>("/api/v1/notifications");
      setNotifications(items);
    } catch {
      // ignore
    }
  }, [user]);

  React.useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading workspace...</p>
      </div>
    );
  }

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(user.role, item.permission)
  );
  const sections = Array.from(new Set(visibleNav.map((i) => i.section)));
  const currentNav = visibleNav.find((i) => pathname.startsWith(i.href));
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  async function markRead(id: string) {
    try {
      await apiRequest("/api/v1/notifications", {
        method: "PATCH",
        body: JSON.stringify({ id }),
      });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
    } catch {
      // ignore
    }
  }

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-150 dark:border-slate-800 dark:bg-slate-900 lg:static lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <Link
            href="/dashboard"
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap dark:text-slate-100"
          >
            ProcureFlow AI
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="rounded-md p-1 text-slate-500 lg:hidden cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {sections.map((section) => (
            <div key={section}>
              <p className="mb-1.5 px-2.5 text-xs font-medium text-slate-400 dark:text-slate-500">
                {section}
              </p>
              <div className="space-y-0.5">
                {visibleNav
                  .filter((item) => item.section === section)
                  .map((item) => {
                    const Icon = item.icon;
                    const active = pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium whitespace-nowrap transition-colors",
                          active
                            ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
            {user.fullName}
          </p>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            {ROLE_LABELS[user.role]} · {user.tenantName}
          </p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 dark:text-slate-500 truncate">
                {user.tenantName}
              </span>
              <span className="text-slate-300 dark:text-slate-700">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {currentNav?.label || "Workspace"}
              </span>
            </div>
          </div>

          <div className="relative flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v);
                void loadNotifications();
              }}
              aria-label="Notifications"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="font-mono tabular-nums text-indigo-700 dark:text-indigo-400">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-11 z-50 w-80 rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Notifications
                  </span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                  {notifications.length === 0 ? (
                    <p className="p-4 text-xs text-slate-500">No notifications yet.</p>
                  ) : (
                    notifications.map((n) => (
                      <div key={n.id} className="p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {n.title}
                          </p>
                          {!n.isRead && (
                            <button
                              type="button"
                              onClick={() => markRead(n.id)}
                              className="text-xs text-indigo-700 hover:underline shrink-0 dark:text-indigo-400 cursor-pointer"
                            >
                              Mark read
                            </button>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                          {n.body}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-6 sm:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
