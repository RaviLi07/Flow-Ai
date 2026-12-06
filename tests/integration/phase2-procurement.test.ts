import { beforeAll, describe, expect, it } from "vitest";
import { resetDbForTests } from "@/server/db/client";
import { ensureDatabaseReady } from "@/server/db/migrate";
import { DEFAULT_TENANT_ID } from "@/server/db/seed";
import { Role } from "@/lib/contracts/enums";
import {
  createRequisition,
  decideApprovalStep,
  submitRequisition,
} from "@/server/modules/requisitions/requisition.service";
import { compareRfqQuotations } from "@/server/modules/comparison/comparison.service";
import { generatePurchaseOrderPdf } from "@/server/modules/purchase-orders/po-pdf";

const adminUser = {
  id: "usr-p2",
  tenantId: DEFAULT_TENANT_ID,
  tenantName: "Meridian",
  email: "manager@meridian.example",
  fullName: "Procurement Lead",
  role: Role.TENANT_ADMIN,
  departmentId: "dept-ops",
  supplierId: null,
};

describe("Phase 2 — Requisitions, Approvals, RFQ Comparison & PO PDF", () => {
  beforeAll(async () => {
    resetDbForTests();
    await ensureDatabaseReady();
  });

  it("creates, submits, and approves a purchase requisition end-to-end", async () => {
    const pr = await createRequisition(adminUser, {
      title: "Test CNC Tooling Pack",
      departmentId: "dept-eng",
      priority: "HIGH",
      items: [
        { description: "Carbide Milling Head", quantity: 4, estimatedUnitPrice: 1200 },
      ],
    });
    expect(pr.totalAmount).toBe("4800.00");

    const submitted = await submitRequisition(adminUser, pr.id);
    expect(submitted.status).toBe("IN_APPROVAL");
    expect(submitted.steps.length).toBeGreaterThan(0);

    const decision = await decideApprovalStep(
      adminUser,
      submitted.steps[0].id,
      "APPROVED",
      "Within Q4 budget"
    );
    expect(decision.entityStatus).toBe("APPROVED");
  });

  it("ranks RFQ quotations using weighted price/delivery/quality scoring", async () => {
    const comparison = await compareRfqQuotations(DEFAULT_TENANT_ID, "rfq-2001");
    expect(comparison.rankings.length).toBe(2);
    expect(comparison.rankings[0].recommended).toBe(true);
    expect(comparison.rankings[0].weightedScore).toBeGreaterThanOrEqual(
      comparison.rankings[1].weightedScore
    );
  });

  it("generates a valid PDF binary buffer for purchase orders", async () => {
    const buf = await generatePurchaseOrderPdf({
      poNumber: "PO-2026-TEST",
      revision: 1,
      status: "ISSUED",
      companyName: "Meridian Industrial Manufacturing",
      companyAddress: "Chicago, IL",
      supplierName: "Vanguard Automation Systems",
      supplierEmail: "quotes@vanguard.example",
      paymentTerms: "NET30",
      expectedDelivery: "2026-12-20",
      totalAmount: "18500.00",
      items: [
        {
          description: "Siemens S7-1500 PLC Controller",
          quantityOrdered: "10.00",
          unit: "EA",
          unitPrice: "1850.00",
          lineTotal: "18500.00",
        },
      ],
    });
    expect(buf.length).toBeGreaterThan(500);
    expect(buf.subarray(0, 4).toString("ascii")).toBe("%PDF");
  });
});
