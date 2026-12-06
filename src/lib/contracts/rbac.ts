import { Role } from "./enums";

export type Permission =
  | "platform:manage"
  | "users:read"
  | "users:manage"
  | "settings:manage"
  | "audit:read"
  | "requisitions:read"
  | "requisitions:write"
  | "approvals:decide"
  | "suppliers:read"
  | "suppliers:manage"
  | "rfqs:read"
  | "rfqs:manage"
  | "quotations:write"
  | "po:read"
  | "po:manage"
  | "po:approve"
  | "po:acknowledge"
  | "inventory:read"
  | "inventory:manage"
  | "grn:manage"
  | "invoices:read"
  | "invoices:manage"
  | "invoices:approve"
  | "analytics:read"
  | "copilot:query";

const ALL_TENANT_PERMS: Permission[] = [
  "users:read",
  "users:manage",
  "settings:manage",
  "audit:read",
  "requisitions:read",
  "requisitions:write",
  "approvals:decide",
  "suppliers:read",
  "suppliers:manage",
  "rfqs:read",
  "rfqs:manage",
  "quotations:write",
  "po:read",
  "po:manage",
  "po:approve",
  "po:acknowledge",
  "inventory:read",
  "inventory:manage",
  "grn:manage",
  "invoices:read",
  "invoices:manage",
  "invoices:approve",
  "analytics:read",
  "copilot:query",
];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  [Role.SUPER_ADMIN]: ["platform:manage", ...ALL_TENANT_PERMS],
  [Role.TENANT_ADMIN]: ALL_TENANT_PERMS,
  [Role.PROCUREMENT_MANAGER]: [
    "users:read",
    "audit:read",
    "requisitions:read",
    "requisitions:write",
    "approvals:decide",
    "suppliers:read",
    "suppliers:manage",
    "rfqs:read",
    "rfqs:manage",
    "quotations:write",
    "po:read",
    "po:manage",
    "po:approve",
    "inventory:read",
    "invoices:read",
    "analytics:read",
    "copilot:query",
  ],
  [Role.BUYER]: [
    "requisitions:read",
    "requisitions:write",
    "suppliers:read",
    "suppliers:manage",
    "rfqs:read",
    "rfqs:manage",
    "quotations:write",
    "po:read",
    "po:manage",
    "inventory:read",
    "analytics:read",
    "copilot:query",
  ],
  [Role.REQUESTER]: [
    "requisitions:read",
    "requisitions:write",
    "suppliers:read",
    "inventory:read",
    "copilot:query",
  ],
  [Role.APPROVER]: [
    "requisitions:read",
    "approvals:decide",
    "po:read",
    "po:approve",
    "analytics:read",
    "copilot:query",
  ],
  [Role.WAREHOUSE_MANAGER]: [
    "po:read",
    "inventory:read",
    "inventory:manage",
    "grn:manage",
    "analytics:read",
    "copilot:query",
  ],
  [Role.FINANCE_CONTROLLER]: [
    "audit:read",
    "requisitions:read",
    "approvals:decide",
    "po:read",
    "po:approve",
    "invoices:read",
    "invoices:manage",
    "invoices:approve",
    "analytics:read",
    "copilot:query",
  ],
  [Role.SUPPLIER]: [
    "rfqs:read",
    "quotations:write",
    "po:read",
    "po:acknowledge",
    "invoices:read",
    "invoices:manage",
  ],
};

export function hasPermission(role: Role, permission: Permission): boolean {
  const perms = ROLE_PERMISSIONS[role];
  if (!perms) return false;
  return perms.includes(permission);
}

export const ROLE_LABELS: Record<Role, string> = {
  [Role.SUPER_ADMIN]: "Super Admin",
  [Role.TENANT_ADMIN]: "Tenant Admin",
  [Role.PROCUREMENT_MANAGER]: "Procurement Manager",
  [Role.BUYER]: "Buyer",
  [Role.REQUESTER]: "Requester",
  [Role.APPROVER]: "Approver",
  [Role.WAREHOUSE_MANAGER]: "Warehouse Manager",
  [Role.FINANCE_CONTROLLER]: "Finance Controller",
  [Role.SUPPLIER]: "Supplier",
};
