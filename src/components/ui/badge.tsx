import { cn } from "./cn";
import { statusLabel } from "@/lib/format";

const POSITIVE = new Set([
  "APPROVED",
  "VERIFIED",
  "PASSED",
  "MATCHED",
  "POSTED",
  "POSTED_TO_ERP",
  "RECEIVED",
  "AWARDED",
  "ACTIVE",
  "COMPLETED",
  "ACKNOWLEDGED",
]);

const WARNING = new Set([
  "IN_APPROVAL",
  "PENDING",
  "PUBLISHED",
  "EVALUATION",
  "ISSUED",
  "PARTIALLY_RECEIVED",
  "HIGH",
  "SUBMITTED",
]);

const NEGATIVE = new Set([
  "REJECTED",
  "DISCREPANCY",
  "SUSPENDED",
  "CANCELLED",
  "MISSING_GRN",
  "PRICE_VARIANCE",
  "QTY_VARIANCE",
  "URGENT",
]);

/**
 * Unboxed typographic status indicator (zero-pill discipline; explicit text + color).
 */
export function StatusText({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const tone = POSITIVE.has(status)
    ? "text-emerald-700 dark:text-emerald-400"
    : NEGATIVE.has(status)
      ? "text-red-700 dark:text-red-400"
      : WARNING.has(status)
        ? "text-amber-700 dark:text-amber-400"
        : "text-slate-600 dark:text-slate-400";

  return (
    <span className={cn("text-xs font-medium whitespace-nowrap", tone, className)}>
      {statusLabel(status)}
    </span>
  );
}
