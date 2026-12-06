import { eq } from "drizzle-orm";
import { db } from "./client";
import {
  tenants,
  roles,
  departments,
  budgets,
  categories,
  products,
  warehouses,
  suppliers,
  supplierDocuments,
  approvalWorkflows,
  requisitions,
  requisitionItems,
  approvalSteps,
  rfqs,
  rfqItems,
  rfqSuppliers,
  quotations,
  quotationItems,
  purchaseOrders,
  purchaseOrderItems,
  grns,
  grnItems,
  inventoryBalances,
  inventoryLedger,
  invoices,
  invoiceItems,
  auditLogs,
  notifications,
} from "./schema";
import { Role } from "@/lib/contracts/enums";
import { ROLE_LABELS } from "@/lib/contracts/rbac";

export const DEFAULT_TENANT_ID = "tenant-acme-001";

export async function seedReferenceData(): Promise<void> {
  // Always ensure all 9 RBAC roles exist
  for (const roleCode of Object.values(Role)) {
    const existing = await db
      .select()
      .from(roles)
      .where(eq(roles.code, roleCode))
      .limit(1);
    if (existing.length === 0) {
      await db.insert(roles).values({
        id: `role-${roleCode.toLowerCase()}`,
        code: roleCode,
        name: ROLE_LABELS[roleCode],
        description: `${ROLE_LABELS[roleCode]} role for ProcureFlow AI`,
      });
    }
  }

  // Check if default tenant already seeded
  const existingTenant = await db
    .select()
    .from(tenants)
    .where(eq(tenants.id, DEFAULT_TENANT_ID))
    .limit(1);

  if (existingTenant.length > 0) {
    return;
  }

  await db.insert(tenants).values({
    id: DEFAULT_TENANT_ID,
    name: "Meridian Industrial Manufacturing",
    slug: "meridian-industrial",
    currency: "USD",
    taxId: "US-84-2910482",
    address: "1400 Harbor Logistics Parkway, Chicago, IL 60607",
    plan: "ENTERPRISE",
    status: "ACTIVE",
  });

  // Departments
  await db.insert(departments).values([
    {
      id: "dept-ops",
      tenantId: DEFAULT_TENANT_ID,
      code: "OPS",
      name: "Plant Operations",
      costCenter: "CC-100",
    },
    {
      id: "dept-eng",
      tenantId: DEFAULT_TENANT_ID,
      code: "ENG",
      name: "Hardware Engineering",
      costCenter: "CC-200",
    },
    {
      id: "dept-it",
      tenantId: DEFAULT_TENANT_ID,
      code: "IT",
      name: "IT Infrastructure",
      costCenter: "CC-300",
    },
    {
      id: "dept-fac",
      tenantId: DEFAULT_TENANT_ID,
      code: "FAC",
      name: "Facilities & Safety",
      costCenter: "CC-400",
    },
  ]);

  // Budgets (FY 2026)
  await db.insert(budgets).values([
    {
      id: "bud-ops-2026",
      tenantId: DEFAULT_TENANT_ID,
      departmentId: "dept-ops",
      fiscalYear: 2026,
      allocatedAmount: "450000.00",
      committedAmount: "84200.00",
      spentAmount: "162400.00",
    },
    {
      id: "bud-eng-2026",
      tenantId: DEFAULT_TENANT_ID,
      departmentId: "dept-eng",
      fiscalYear: 2026,
      allocatedAmount: "320000.00",
      committedAmount: "46500.00",
      spentAmount: "118900.00",
    },
    {
      id: "bud-it-2026",
      tenantId: DEFAULT_TENANT_ID,
      departmentId: "dept-it",
      fiscalYear: 2026,
      allocatedAmount: "210000.00",
      committedAmount: "28800.00",
      spentAmount: "91500.00",
    },
    {
      id: "bud-fac-2026",
      tenantId: DEFAULT_TENANT_ID,
      departmentId: "dept-fac",
      fiscalYear: 2026,
      allocatedAmount: "140000.00",
      committedAmount: "14000.00",
      spentAmount: "48200.00",
    },
  ]);

  // Categories
  await db.insert(categories).values([
    { id: "cat-elec", tenantId: DEFAULT_TENANT_ID, code: "ELEC", name: "Industrial Electronics" },
    { id: "cat-mech", tenantId: DEFAULT_TENANT_ID, code: "MECH", name: "Mechanical Components" },
    { id: "cat-it", tenantId: DEFAULT_TENANT_ID, code: "IT", name: "Compute & Networking" },
    { id: "cat-ppe", tenantId: DEFAULT_TENANT_ID, code: "PPE", name: "Safety & Consumables" },
  ]);

  // Products
  await db.insert(products).values([
    {
      id: "prod-plc",
      tenantId: DEFAULT_TENANT_ID,
      sku: "SKU-PLC-400",
      name: "Siemens S7-1500 PLC Controller",
      categoryId: "cat-elec",
      unit: "EA",
      standardPrice: "1850.00",
      reorderPoint: 12,
    },
    {
      id: "prod-servo",
      tenantId: DEFAULT_TENANT_ID,
      sku: "SKU-SRV-220",
      name: "Brushless Industrial Servo Drive 2.2kW",
      categoryId: "cat-mech",
      unit: "EA",
      standardPrice: "940.00",
      reorderPoint: 15,
    },
    {
      id: "prod-switch",
      tenantId: DEFAULT_TENANT_ID,
      sku: "SKU-NET-48P",
      name: "48-Port Managed 10G Core Switch",
      categoryId: "cat-it",
      unit: "EA",
      standardPrice: "2400.00",
      reorderPoint: 6,
    },
    {
      id: "prod-sensor",
      tenantId: DEFAULT_TENANT_ID,
      sku: "SKU-SNS-IND",
      name: "Optical Proximity Sensor IP67",
      categoryId: "cat-elec",
      unit: "BOX",
      standardPrice: "310.00",
      reorderPoint: 25,
    },
    {
      id: "prod-gloves",
      tenantId: DEFAULT_TENANT_ID,
      sku: "SKU-PPE-900",
      name: "Cut-Resistant Assembly Gloves (Case of 50)",
      categoryId: "cat-ppe",
      unit: "CS",
      standardPrice: "145.00",
      reorderPoint: 30,
    },
  ]);

  // Warehouses
  await db.insert(warehouses).values([
    {
      id: "wh-chi",
      tenantId: DEFAULT_TENANT_ID,
      code: "WH-CHI",
      name: "Chicago Central Distribution",
      location: "Chicago, IL",
    },
    {
      id: "wh-dal",
      tenantId: DEFAULT_TENANT_ID,
      code: "WH-DAL",
      name: "Dallas Assembly Hub",
      location: "Dallas, TX",
    },
  ]);

  // Suppliers
  await db.insert(suppliers).values([
    {
      id: "sup-vanguard",
      tenantId: DEFAULT_TENANT_ID,
      code: "SUP-001",
      name: "Vanguard Automation Systems",
      email: "quotes@vanguard-auto.example",
      phone: "+1-312-555-0148",
      category: "Industrial Electronics",
      taxId: "US-36-7821901",
      paymentTerms: "NET30",
      rating: "4.80",
      status: "VERIFIED",
    },
    {
      id: "sup-kestrel",
      tenantId: DEFAULT_TENANT_ID,
      code: "SUP-002",
      name: "Kestrel Precision Components",
      email: "sales@kestrel-precision.example",
      phone: "+1-214-555-0192",
      category: "Mechanical Components",
      taxId: "US-75-4410982",
      paymentTerms: "NET45",
      rating: "4.55",
      status: "VERIFIED",
    },
    {
      id: "sup-northstar",
      tenantId: DEFAULT_TENANT_ID,
      code: "SUP-003",
      name: "Northstar Enterprise Networks",
      email: "rfq@northstar-net.example",
      phone: "+1-415-555-0114",
      category: "Compute & Networking",
      taxId: "US-94-5581209",
      paymentTerms: "NET30",
      rating: "4.35",
      status: "VERIFIED",
    },
    {
      id: "sup-apex",
      tenantId: DEFAULT_TENANT_ID,
      code: "SUP-004",
      name: "Apex Industrial Safety Supply",
      email: "orders@apex-safety.example",
      phone: "+1-614-555-0177",
      category: "Safety & Consumables",
      taxId: "US-31-9045123",
      paymentTerms: "NET15",
      rating: "4.10",
      status: "PENDING",
    },
  ]);

  await db.insert(supplierDocuments).values([
    {
      id: "sdoc-1",
      tenantId: DEFAULT_TENANT_ID,
      supplierId: "sup-vanguard",
      docType: "ISO 9001 Certificate",
      fileName: "vanguard-iso9001-2026.pdf",
      verified: true,
    },
    {
      id: "sdoc-2",
      tenantId: DEFAULT_TENANT_ID,
      supplierId: "sup-kestrel",
      docType: "W-9 Tax Form",
      fileName: "kestrel-w9-signed.pdf",
      verified: true,
    },
    {
      id: "sdoc-3",
      tenantId: DEFAULT_TENANT_ID,
      supplierId: "sup-apex",
      docType: "Certificate of Insurance",
      fileName: "apex-coi-pending.pdf",
      verified: false,
    },
  ]);

  // Approval Workflows
  await db.insert(approvalWorkflows).values([
    {
      id: "wf-std",
      tenantId: DEFAULT_TENANT_ID,
      name: "Standard Operational Spend (< $25k)",
      entityType: "REQUISITION",
      minAmount: "0.00",
      maxAmount: "24999.99",
      approverRoles: [Role.APPROVER],
      isActive: true,
    },
    {
      id: "wf-capex",
      tenantId: DEFAULT_TENANT_ID,
      name: "Capital & High-Value Spend (>= $25k)",
      entityType: "REQUISITION",
      minAmount: "25000.00",
      maxAmount: null,
      approverRoles: [Role.PROCUREMENT_MANAGER, Role.FINANCE_CONTROLLER],
      isActive: true,
    },
  ]);

  // Requisitions
  await db.insert(requisitions).values([
    {
      id: "pr-1001",
      tenantId: DEFAULT_TENANT_ID,
      prNumber: "PR-2026-0001",
      title: "Line 4 PLC & Servo Retrofit Pack",
      justification: "Replace legacy controllers ahead of Q4 throughput expansion",
      departmentId: "dept-ops",
      requesterId: "system-seed",
      priority: "HIGH",
      neededBy: "2026-12-22",
      status: "IN_APPROVAL",
      totalAmount: "31600.00",
    },
    {
      id: "pr-1002",
      tenantId: DEFAULT_TENANT_ID,
      prNumber: "PR-2026-0002",
      title: "Core Data Center 10G Switch Refresh",
      justification: "Redundant top-of-rack switches for Chicago facility",
      departmentId: "dept-it",
      requesterId: "system-seed",
      priority: "URGENT",
      neededBy: "2026-12-18",
      status: "APPROVED",
      totalAmount: "14400.00",
    },
    {
      id: "pr-1003",
      tenantId: DEFAULT_TENANT_ID,
      prNumber: "PR-2026-0003",
      title: "Q1 Assembly Floor Safety PPE Restock",
      justification: "Quarterly replenishment for Dallas and Chicago floors",
      departmentId: "dept-fac",
      requesterId: "system-seed",
      priority: "MEDIUM",
      neededBy: "2027-01-05",
      status: "DRAFT",
      totalAmount: "5800.00",
    },
  ]);

  await db.insert(requisitionItems).values([
    {
      id: "pri-1",
      tenantId: DEFAULT_TENANT_ID,
      requisitionId: "pr-1001",
      productId: "prod-plc",
      description: "Siemens S7-1500 PLC Controller",
      quantity: "12.00",
      unit: "EA",
      estimatedUnitPrice: "1850.00",
      lineTotal: "22200.00",
    },
    {
      id: "pri-2",
      tenantId: DEFAULT_TENANT_ID,
      requisitionId: "pr-1001",
      productId: "prod-servo",
      description: "Brushless Industrial Servo Drive 2.2kW",
      quantity: "10.00",
      unit: "EA",
      estimatedUnitPrice: "940.00",
      lineTotal: "9400.00",
    },
    {
      id: "pri-3",
      tenantId: DEFAULT_TENANT_ID,
      requisitionId: "pr-1002",
      productId: "prod-switch",
      description: "48-Port Managed 10G Core Switch",
      quantity: "6.00",
      unit: "EA",
      estimatedUnitPrice: "2400.00",
      lineTotal: "14400.00",
    },
    {
      id: "pri-4",
      tenantId: DEFAULT_TENANT_ID,
      requisitionId: "pr-1003",
      productId: "prod-gloves",
      description: "Cut-Resistant Assembly Gloves (Case of 50)",
      quantity: "40.00",
      unit: "CS",
      estimatedUnitPrice: "145.00",
      lineTotal: "5800.00",
    },
  ]);

  // Pending approval steps for PR-2026-0001
  await db.insert(approvalSteps).values([
    {
      id: "step-1",
      tenantId: DEFAULT_TENANT_ID,
      entityType: "REQUISITION",
      entityId: "pr-1001",
      stepOrder: 1,
      requiredRole: Role.PROCUREMENT_MANAGER,
      status: "PENDING",
    },
    {
      id: "step-2",
      tenantId: DEFAULT_TENANT_ID,
      entityType: "REQUISITION",
      entityId: "pr-1001",
      stepOrder: 2,
      requiredRole: Role.FINANCE_CONTROLLER,
      status: "PENDING",
    },
  ]);

  // RFQ + Quotations
  await db.insert(rfqs).values([
    {
      id: "rfq-2001",
      tenantId: DEFAULT_TENANT_ID,
      rfqNumber: "RFQ-2026-0001",
      title: "10G Managed Switches — Chicago Core Refresh",
      requisitionId: "pr-1002",
      deadline: "2026-12-15",
      status: "PUBLISHED",
      createdBy: "system-seed",
    },
  ]);

  await db.insert(rfqItems).values([
    {
      id: "rfqi-1",
      tenantId: DEFAULT_TENANT_ID,
      rfqId: "rfq-2001",
      productId: "prod-switch",
      description: "48-Port Managed 10G Core Switch",
      quantity: "6.00",
      unit: "EA",
      targetUnitPrice: "2400.00",
    },
  ]);

  await db.insert(rfqSuppliers).values([
    { id: "rfqs-1", tenantId: DEFAULT_TENANT_ID, rfqId: "rfq-2001", supplierId: "sup-northstar" },
    { id: "rfqs-2", tenantId: DEFAULT_TENANT_ID, rfqId: "rfq-2001", supplierId: "sup-vanguard" },
  ]);

  await db.insert(quotations).values([
    {
      id: "qt-3001",
      tenantId: DEFAULT_TENANT_ID,
      quoteNumber: "QT-2026-0001",
      rfqId: "rfq-2001",
      supplierId: "sup-northstar",
      totalAmount: "13680.00",
      deliveryDays: 7,
      paymentTerms: "NET30",
      notes: "Includes 3-year next-business-day hardware replacement",
      status: "SUBMITTED",
    },
    {
      id: "qt-3002",
      tenantId: DEFAULT_TENANT_ID,
      quoteNumber: "QT-2026-0002",
      rfqId: "rfq-2001",
      supplierId: "sup-vanguard",
      totalAmount: "14100.00",
      deliveryDays: 5,
      paymentTerms: "NET30",
      notes: "In stock at Chicago regional depot; 5-day guaranteed delivery",
      status: "SUBMITTED",
    },
  ]);

  await db.insert(quotationItems).values([
    {
      id: "qti-1",
      tenantId: DEFAULT_TENANT_ID,
      quotationId: "qt-3001",
      rfqItemId: "rfqi-1",
      description: "48-Port Managed 10G Core Switch",
      quantity: "6.00",
      unitPrice: "2280.00",
      lineTotal: "13680.00",
    },
    {
      id: "qti-2",
      tenantId: DEFAULT_TENANT_ID,
      quotationId: "qt-3002",
      rfqItemId: "rfqi-1",
      description: "48-Port Managed 10G Core Switch",
      quantity: "6.00",
      unitPrice: "2350.00",
      lineTotal: "14100.00",
    },
  ]);

  // Purchase Orders
  await db.insert(purchaseOrders).values([
    {
      id: "po-4001",
      tenantId: DEFAULT_TENANT_ID,
      poNumber: "PO-2026-0001",
      supplierId: "sup-vanguard",
      warehouseId: "wh-chi",
      status: "RECEIVED",
      revision: 1,
      totalAmount: "18500.00",
      paymentTerms: "NET30",
      expectedDelivery: "2026-12-01",
      notes: "Standard freight prepaid to Dock B",
      createdBy: "system-seed",
      approvedBy: "system-seed",
      issuedAt: new Date("2026-11-18T14:00:00Z"),
      acknowledgedAt: new Date("2026-11-19T09:15:00Z"),
    },
    {
      id: "po-4002",
      tenantId: DEFAULT_TENANT_ID,
      poNumber: "PO-2026-0002",
      supplierId: "sup-kestrel",
      warehouseId: "wh-dal",
      status: "ISSUED",
      revision: 1,
      totalAmount: "14100.00",
      paymentTerms: "NET45",
      expectedDelivery: "2026-12-20",
      notes: "Deliver to Dallas Assembly Hub Receiving",
      createdBy: "system-seed",
      approvedBy: "system-seed",
      issuedAt: new Date("2026-12-02T11:30:00Z"),
    },
  ]);

  await db.insert(purchaseOrderItems).values([
    {
      id: "poi-1",
      tenantId: DEFAULT_TENANT_ID,
      purchaseOrderId: "po-4001",
      productId: "prod-plc",
      description: "Siemens S7-1500 PLC Controller",
      quantityOrdered: "10.00",
      quantityReceived: "10.00",
      unit: "EA",
      unitPrice: "1850.00",
      lineTotal: "18500.00",
    },
    {
      id: "poi-2",
      tenantId: DEFAULT_TENANT_ID,
      purchaseOrderId: "po-4002",
      productId: "prod-servo",
      description: "Brushless Industrial Servo Drive 2.2kW",
      quantityOrdered: "15.00",
      quantityReceived: "0.00",
      unit: "EA",
      unitPrice: "940.00",
      lineTotal: "14100.00",
    },
  ]);

  // Posted GRN for PO-2026-0001
  await db.insert(grns).values([
    {
      id: "grn-5001",
      tenantId: DEFAULT_TENANT_ID,
      grnNumber: "GRN-2026-0001",
      purchaseOrderId: "po-4001",
      warehouseId: "wh-chi",
      receivedBy: "system-seed",
      status: "POSTED",
      deliveryNoteRef: "DN-VAN-88412",
      notes: "All 10 units inspected and passed bench check",
      postedAt: new Date("2026-12-01T16:20:00Z"),
    },
  ]);

  await db.insert(grnItems).values([
    {
      id: "grni-1",
      tenantId: DEFAULT_TENANT_ID,
      grnId: "grn-5001",
      purchaseOrderItemId: "poi-1",
      productId: "prod-plc",
      description: "Siemens S7-1500 PLC Controller",
      quantityReceived: "10.00",
      quantityRejected: "0.00",
    },
  ]);

  // Inventory Balances (including two items below reorder point for alerts)
  await db.insert(inventoryBalances).values([
    {
      id: "inv-1",
      tenantId: DEFAULT_TENANT_ID,
      warehouseId: "wh-chi",
      productId: "prod-plc",
      quantityOnHand: "18.00",
      quantityReserved: "2.00",
    },
    {
      id: "inv-2",
      tenantId: DEFAULT_TENANT_ID,
      warehouseId: "wh-chi",
      productId: "prod-servo",
      quantityOnHand: "9.00",
      quantityReserved: "0.00",
    },
    {
      id: "inv-3",
      tenantId: DEFAULT_TENANT_ID,
      warehouseId: "wh-chi",
      productId: "prod-switch",
      quantityOnHand: "4.00",
      quantityReserved: "1.00",
    },
    {
      id: "inv-4",
      tenantId: DEFAULT_TENANT_ID,
      warehouseId: "wh-dal",
      productId: "prod-sensor",
      quantityOnHand: "42.00",
      quantityReserved: "5.00",
    },
    {
      id: "inv-5",
      tenantId: DEFAULT_TENANT_ID,
      warehouseId: "wh-dal",
      productId: "prod-gloves",
      quantityOnHand: "14.00",
      quantityReserved: "0.00",
    },
  ]);

  await db.insert(inventoryLedger).values([
    {
      id: "led-1",
      tenantId: DEFAULT_TENANT_ID,
      warehouseId: "wh-chi",
      productId: "prod-plc",
      movementType: "RECEIPT",
      quantityDelta: "10.00",
      referenceType: "GRN",
      referenceId: "grn-5001",
      notes: "Posted receipt GRN-2026-0001 against PO-2026-0001",
      createdBy: "system-seed",
    },
  ]);

  // Invoices
  await db.insert(invoices).values([
    {
      id: "inv-6001",
      tenantId: DEFAULT_TENANT_ID,
      invoiceNumber: "INV-VAN-9910",
      purchaseOrderId: "po-4001",
      supplierId: "sup-vanguard",
      invoiceDate: "2026-12-02",
      dueDate: "2027-01-01",
      subtotal: "18500.00",
      taxAmount: "0.00",
      totalAmount: "18500.00",
      status: "MATCHED",
      matchResult: "PASSED",
      matchNotes: "3-Way Match passed: PO ($18,500.00), GRN (10.00 EA), Invoice ($18,500.00)",
      createdBy: "system-seed",
    },
    {
      id: "inv-6002",
      tenantId: DEFAULT_TENANT_ID,
      invoiceNumber: "INV-KES-4421",
      purchaseOrderId: "po-4002",
      supplierId: "sup-kestrel",
      invoiceDate: "2026-12-04",
      dueDate: "2027-01-18",
      subtotal: "14850.00",
      taxAmount: "0.00",
      totalAmount: "14850.00",
      status: "DISCREPANCY",
      matchResult: "MISSING_GRN",
      matchNotes: "No posted GRN found for PO-2026-0002; invoice total exceeds PO by 5.32%",
      createdBy: "system-seed",
    },
  ]);

  await db.insert(invoiceItems).values([
    {
      id: "invi-1",
      tenantId: DEFAULT_TENANT_ID,
      invoiceId: "inv-6001",
      description: "Siemens S7-1500 PLC Controller",
      quantity: "10.00",
      unitPrice: "1850.00",
      lineTotal: "18500.00",
    },
    {
      id: "invi-2",
      tenantId: DEFAULT_TENANT_ID,
      invoiceId: "inv-6002",
      description: "Brushless Industrial Servo Drive 2.2kW",
      quantity: "15.00",
      unitPrice: "990.00",
      lineTotal: "14850.00",
    },
  ]);

  await db.insert(auditLogs).values([
    {
      id: "aud-1",
      tenantId: DEFAULT_TENANT_ID,
      actorId: "system-seed",
      actorEmail: "system@meridian.example",
      action: "GRN_POSTED",
      entityType: "GRN",
      entityId: "grn-5001",
      metadata: { grnNumber: "GRN-2026-0001", purchaseOrder: "PO-2026-0001" },
    },
    {
      id: "aud-2",
      tenantId: DEFAULT_TENANT_ID,
      actorId: "system-seed",
      actorEmail: "system@meridian.example",
      action: "INVOICE_MATCHED",
      entityType: "INVOICE",
      entityId: "inv-6001",
      metadata: { invoiceNumber: "INV-VAN-9910", matchResult: "PASSED" },
    },
  ]);

  await db.insert(notifications).values([
    {
      id: "not-1",
      tenantId: DEFAULT_TENANT_ID,
      title: "Approval required: PR-2026-0001",
      body: "Line 4 PLC & Servo Retrofit Pack ($31,600.00) is awaiting Procurement Manager review.",
      category: "APPROVAL",
      isRead: false,
    },
    {
      id: "not-2",
      tenantId: DEFAULT_TENANT_ID,
      title: "Reorder point triggered: 3 SKUs low",
      body: "Servo Drive 2.2kW, 48-Port 10G Core Switch, and Assembly Gloves are below reorder thresholds.",
      category: "INVENTORY",
      isRead: false,
    },
    {
      id: "not-3",
      tenantId: DEFAULT_TENANT_ID,
      title: "Invoice discrepancy: INV-KES-4421",
      body: "Invoice exceeds PO-2026-0002 by $750.00 and has no posted goods receipt.",
      category: "FINANCE",
      isRead: false,
    },
  ]);
}

if (typeof require !== "undefined" && require.main === module) {
  import("./migrate")
    .then((m) => m.runMigrations())
    .then(() => seedReferenceData())
    .then(() => {
      console.log("Database seed complete.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}
