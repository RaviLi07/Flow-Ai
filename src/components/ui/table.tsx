import * as React from "react";
import { cn } from "./cn";

export function DataTable({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full border-collapse text-left text-sm">
        {children}
      </table>
    </div>
  );
}

export function Th({
  children,
  align = "left",
  className,
}: {
  children: React.ReactNode;
  align?: "left" | "right";
  className?: string;
}) {
  return (
    <th
      className={cn(
        "border-b border-slate-200 px-4 py-2.5 text-xs font-medium text-slate-500 whitespace-nowrap dark:border-slate-800 dark:text-slate-400",
        align === "right" && "text-right",
        className
      )}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  align = "left",
  mono = false,
  className,
}: {
  children: React.ReactNode;
  align?: "left" | "right";
  mono?: boolean;
  className?: string;
}) {
  return (
    <td
      className={cn(
        "border-b border-slate-100 px-4 py-2.5 text-sm text-slate-800 dark:border-slate-800/70 dark:text-slate-200",
        align === "right" && "text-right",
        mono && "font-mono text-xs tabular-nums",
        className
      )}
    >
      {children}
    </td>
  );
}
