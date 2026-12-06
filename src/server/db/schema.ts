import {
  pgTable,
  text,
  numeric,
  integer,
  boolean,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

// 1. Tenants
export const tenants = pgTable("tenants", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  currency: text("currency").notNull().default("USD"),
  taxId: text("tax_id"),
  address: text("address"),
  plan: text("plan").notNull().default("ENTERPRISE"),
  status: text("status").notNull().default("ACTIVE"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 2. Roles
export const roles = pgTable("roles", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
});

// 3. Departments
export const departments = pgTable("departments", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  code: text("code").notNull(),
  name: text("name").notNull(),
  costCenter: text("cost_center"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 4. Users
export const users = pgTable("users", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  email: text("email").notNull().unique(),
  fullName: text("full_name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull(),
  departmentId: text("department_id"),
  supplierId: text("supplier_id"),
  status: text("status").notNull().default("ACTIVE"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 5. User Invitations
export const userInvitations = pgTable("user_invitations", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  email: text("email").notNull(),
  role: text("role").notNull(),
  token: text("token").notNull().unique(),
  invitedBy: text("invited_by").notNull(),
  acceptedAt: timestamp("accepted_at"),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 6. Password Reset Tokens
export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  tokenHash: text("token_hash").notNull(),
  usedAt: timestamp("used_at"),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 7. Budgets
export const budgets = pgTable("budgets", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  departmentId: text("department_id").notNull(),
  fiscalYear: integer("fiscal_year").notNull(),
  allocatedAmount: numeric("allocated_amount", { precision: 14, scale: 2 }).notNull(),
  committedAmount: numeric("committed_amount", { precision: 14, scale: 2 }).notNull().default("0.00"),
  spentAmount: numeric("spent_amount", { precision: 14, scale: 2 }).notNull().default("0.00"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 8. Categories
export const categories = pgTable("categories", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  code: text("code").notNull(),
  name: text("name").notNull(),
  description: text("description"),
});

// 9. Products / Catalog SKUs
export const products = pgTable("products", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  sku: text("sku").notNull(),
  name: text("name").notNull(),
  categoryId: text("category_id"),
  unit: text("unit").notNull().default("EA"),
  standardPrice: numeric("standard_price", { precision: 14, scale: 2 }).notNull().default("0.00"),
  reorderPoint: integer("reorder_point").notNull().default(10),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 10. Warehouses
export const warehouses = pgTable("warehouses", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  code: text("code").notNull(),
  name: text("name").notNull(),
  location: text("location").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 11. Suppliers
export const suppliers = pgTable("suppliers", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  code: text("code").notNull(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  category: text("category").notNull().default("General"),
  taxId: text("tax_id"),
  paymentTerms: text("payment_terms").notNull().default("NET30"),
  rating: numeric("rating", { precision: 3, scale: 2 }).notNull().default("4.20"),
  status: text("status").notNull().default("PENDING"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 12. Supplier Documents
export const supplierDocuments = pgTable("supplier_documents", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  supplierId: text("supplier_id").notNull(),
  docType: text("doc_type").notNull(),
  fileName: text("file_name").notNull(),
  verified: boolean("verified").notNull().default(false),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 13. Approval Workflows
export const approvalWorkflows = pgTable("approval_workflows", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  name: text("name").notNull(),
  entityType: text("entity_type").notNull().default("REQUISITION"),
  minAmount: numeric("min_amount", { precision: 14, scale: 2 }).notNull().default("0.00"),
  maxAmount: numeric("max_amount", { precision: 14, scale: 2 }),
  approverRoles: jsonb("approver_roles").$type<string[]>().notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 14. Requisitions (PR)
export const requisitions = pgTable("requisitions", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  prNumber: text("pr_number").notNull(),
  title: text("title").notNull(),
  justification: text("justification"),
  departmentId: text("department_id").notNull(),
  requesterId: text("requester_id").notNull(),
  priority: text("priority").notNull().default("MEDIUM"),
  neededBy: text("needed_by"),
  status: text("status").notNull().default("DRAFT"),
  totalAmount: numeric("total_amount", { precision: 14, scale: 2 }).notNull().default("0.00"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// 15. Requisition Line Items
export const requisitionItems = pgTable("requisition_items", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  requisitionId: text("requisition_id").notNull(),
  productId: text("product_id"),
  description: text("description").notNull(),
  quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull(),
  unit: text("unit").notNull().default("EA"),
  estimatedUnitPrice: numeric("estimated_unit_price", { precision: 14, scale: 2 }).notNull(),
  lineTotal: numeric("line_total", { precision: 14, scale: 2 }).notNull(),
});

// 16. Approval Steps
export const approvalSteps = pgTable("approval_steps", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  stepOrder: integer("step_order").notNull(),
  requiredRole: text("required_role").notNull(),
  status: text("status").notNull().default("PENDING"),
  decidedBy: text("decided_by"),
  comment: text("comment"),
  decidedAt: timestamp("decided_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 17. RFQs
export const rfqs = pgTable("rfqs", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  rfqNumber: text("rfq_number").notNull(),
  title: text("title").notNull(),
  requisitionId: text("requisition_id"),
  deadline: text("deadline"),
  status: text("status").notNull().default("DRAFT"),
  awardedSupplierId: text("awarded_supplier_id"),
  awardedQuotationId: text("awarded_quotation_id"),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 18. RFQ Line Items
export const rfqItems = pgTable("rfq_items", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  rfqId: text("rfq_id").notNull(),
  productId: text("product_id"),
  description: text("description").notNull(),
  quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull(),
  unit: text("unit").notNull().default("EA"),
  targetUnitPrice: numeric("target_unit_price", { precision: 14, scale: 2 }).notNull().default("0.00"),
});

// 19. RFQ Invited Suppliers
export const rfqSuppliers = pgTable("rfq_suppliers", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  rfqId: text("rfq_id").notNull(),
  supplierId: text("supplier_id").notNull(),
  invitedAt: timestamp("invited_at").defaultNow().notNull(),
});

// 20. Quotations
export const quotations = pgTable("quotations", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  quoteNumber: text("quote_number").notNull(),
  rfqId: text("rfq_id").notNull(),
  supplierId: text("supplier_id").notNull(),
  totalAmount: numeric("total_amount", { precision: 14, scale: 2 }).notNull(),
  deliveryDays: integer("delivery_days").notNull().default(14),
  paymentTerms: text("payment_terms").notNull().default("NET30"),
  notes: text("notes"),
  status: text("status").notNull().default("SUBMITTED"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 21. Quotation Items
export const quotationItems = pgTable("quotation_items", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  quotationId: text("quotation_id").notNull(),
  rfqItemId: text("rfq_item_id"),
  description: text("description").notNull(),
  quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull(),
  unitPrice: numeric("unit_price", { precision: 14, scale: 2 }).notNull(),
  lineTotal: numeric("line_total", { precision: 14, scale: 2 }).notNull(),
});

// 22. Purchase Orders
export const purchaseOrders = pgTable("purchase_orders", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  poNumber: text("po_number").notNull(),
  requisitionId: text("requisition_id"),
  rfqId: text("rfq_id"),
  supplierId: text("supplier_id").notNull(),
  warehouseId: text("warehouse_id"),
  status: text("status").notNull().default("DRAFT"),
  revision: integer("revision").notNull().default(1),
  totalAmount: numeric("total_amount", { precision: 14, scale: 2 }).notNull().default("0.00"),
  paymentTerms: text("payment_terms").notNull().default("NET30"),
  expectedDelivery: text("expected_delivery"),
  notes: text("notes"),
  createdBy: text("created_by").notNull(),
  approvedBy: text("approved_by"),
  issuedAt: timestamp("issued_at"),
  acknowledgedAt: timestamp("acknowledged_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 23. Purchase Order Items
export const purchaseOrderItems = pgTable("purchase_order_items", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  purchaseOrderId: text("purchase_order_id").notNull(),
  productId: text("product_id"),
  description: text("description").notNull(),
  quantityOrdered: numeric("quantity_ordered", { precision: 12, scale: 2 }).notNull(),
  quantityReceived: numeric("quantity_received", { precision: 12, scale: 2 }).notNull().default("0.00"),
  unit: text("unit").notNull().default("EA"),
  unitPrice: numeric("unit_price", { precision: 14, scale: 2 }).notNull(),
  lineTotal: numeric("line_total", { precision: 14, scale: 2 }).notNull(),
});

// 24. Goods Receipt Notes (GRNs)
export const grns = pgTable("grns", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  grnNumber: text("grn_number").notNull(),
  purchaseOrderId: text("purchase_order_id").notNull(),
  warehouseId: text("warehouse_id").notNull(),
  receivedBy: text("received_by").notNull(),
  status: text("status").notNull().default("DRAFT"),
  deliveryNoteRef: text("delivery_note_ref"),
  notes: text("notes"),
  postedAt: timestamp("posted_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 25. GRN Items
export const grnItems = pgTable("grn_items", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  grnId: text("grn_id").notNull(),
  purchaseOrderItemId: text("purchase_order_item_id"),
  productId: text("product_id"),
  description: text("description").notNull(),
  quantityReceived: numeric("quantity_received", { precision: 12, scale: 2 }).notNull(),
  quantityRejected: numeric("quantity_rejected", { precision: 12, scale: 2 }).notNull().default("0.00"),
});

// 26. Inventory Balances
export const inventoryBalances = pgTable("inventory_balances", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  warehouseId: text("warehouse_id").notNull(),
  productId: text("product_id").notNull(),
  quantityOnHand: numeric("quantity_on_hand", { precision: 12, scale: 2 }).notNull().default("0.00"),
  quantityReserved: numeric("quantity_reserved", { precision: 12, scale: 2 }).notNull().default("0.00"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// 27. Inventory Ledger
export const inventoryLedger = pgTable("inventory_ledger", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  warehouseId: text("warehouse_id").notNull(),
  productId: text("product_id").notNull(),
  movementType: text("movement_type").notNull(),
  quantityDelta: numeric("quantity_delta", { precision: 12, scale: 2 }).notNull(),
  referenceType: text("reference_type").notNull(),
  referenceId: text("reference_id").notNull(),
  notes: text("notes"),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 28. Inventory Transfers
export const inventoryTransfers = pgTable("inventory_transfers", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  transferNumber: text("transfer_number").notNull(),
  fromWarehouseId: text("from_warehouse_id").notNull(),
  toWarehouseId: text("to_warehouse_id").notNull(),
  productId: text("product_id").notNull(),
  quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull(),
  status: text("status").notNull().default("COMPLETED"),
  notes: text("notes"),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 29. Invoices
export const invoices = pgTable("invoices", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  invoiceNumber: text("invoice_number").notNull(),
  purchaseOrderId: text("purchase_order_id").notNull(),
  supplierId: text("supplier_id").notNull(),
  invoiceDate: text("invoice_date").notNull(),
  dueDate: text("due_date").notNull(),
  subtotal: numeric("subtotal", { precision: 14, scale: 2 }).notNull(),
  taxAmount: numeric("tax_amount", { precision: 14, scale: 2 }).notNull().default("0.00"),
  totalAmount: numeric("total_amount", { precision: 14, scale: 2 }).notNull(),
  status: text("status").notNull().default("DRAFT"),
  matchResult: text("match_result").notNull().default("PENDING"),
  matchNotes: text("match_notes"),
  erpReference: text("erp_reference"),
  approvedBy: text("approved_by"),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 30. Invoice Line Items
export const invoiceItems = pgTable("invoice_items", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  invoiceId: text("invoice_id").notNull(),
  description: text("description").notNull(),
  quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull(),
  unitPrice: numeric("unit_price", { precision: 14, scale: 2 }).notNull(),
  lineTotal: numeric("line_total", { precision: 14, scale: 2 }).notNull(),
});

// 31. Audit Logs & Notifications
export const auditLogs = pgTable("audit_logs", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  actorId: text("actor_id"),
  actorEmail: text("actor_email"),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const notifications = pgTable("notifications", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  userId: text("user_id"),
  title: text("title").notNull(),
  body: text("body").notNull(),
  category: text("category").notNull().default("INFO"),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
