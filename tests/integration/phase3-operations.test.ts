import { beforeAll, describe, expect, it } from "vitest";
import { resetDbForTests } from "@/server/db/client";
import { ensureDatabaseReady } from "@/server/db/migrate";
import { DEFAULT_TENANT_ID } from "@/server/db/seed";
import { Role } from "@/lib/contracts/enums";
import { createGrn, postGrn } from "@/server/modules/grns/grn.service";
import {
  executeStockTransfer,
  getReorderAlerts,
  listInventoryBalances,
} from "@/server/modules/inventory/inventory.service";
import { extractInvoiceFromText } from "@/server/modules/invoices/ocr.service";
import { runThreeWayMatch } from "@/server/modules/invoices/three-way-match.service";

const opsUser = {
  id: "usr-p3",
  tenantId: DEFAULT_TENANT_ID,
  tenantName: "Meridian",
  email: "ops@meridian.example",
  fullName: "Operations Manager",
  role: Role.TENANT_ADMIN,
  departmentId: "dept-ops",
  supplierId: null,
};

describe("Phase 3 — GRNs, Inventory Transfers, OCR & 3-Way Match", () => {
  beforeAll(async () => {
    resetDbForTests();
    await ensureDatabaseReady();
  });

  it("posts a GRN and updates warehouse inventory & PO status", async () => {
    const grn = await createGrn(opsUser, {
      purchaseOrderId: "po-4002",
      warehouseId: "wh-dal",
      deliveryNoteRef: "DN-TEST-77",
      items: [
        {
          purchaseOrderItemId: "poi-2",
          productId: "prod-servo",
          description: "Brushless Industrial Servo Drive 2.2kW",
          quantityReceived: 15,
        },
      ],
    });
    const posted = await postGrn(opsUser, grn.id);
    expect(posted.status).toBe("POSTED");
    expect(posted.purchaseOrderStatus).toBe("RECEIVED");
  });

  it("executes an inter-warehouse stock transfer and detects reorder alerts", async () => {
    const trf = await executeStockTransfer(opsUser, {
      fromWarehouseId: "wh-chi",
      toWarehouseId: "wh-dal",
      productId: "prod-plc",
      quantity: 3,
      notes: "Line 2 urgent rebalance",
    });
    expect(trf.status).toBe("COMPLETED");

    const balances = await listInventoryBalances(DEFAULT_TENANT_ID);
    const dalPlc = balances.find(
      (b) => b.warehouseId === "wh-dal" && b.productId === "prod-plc"
    );
    expect(Number(dalPlc?.quantityOnHand)).toBe(3);

    const alerts = await getReorderAlerts(DEFAULT_TENANT_ID);
    expect(alerts.length).toBeGreaterThan(0);
  });

  it("extracts invoice fields via OCR and validates 3-way match", async () => {
    const parsed = extractInvoiceFromText(
      "Invoice No: INV-8821\nPO Number: PO-2026-0001\nDate: 2026-12-05\nDue Date: 2027-01-04\n- PLC Controller 10 x $1850.00\nSubtotal: $18,500.00\nTotal Due: $18,500.00"
    );
    expect(parsed.invoiceNumber).toBe("INV-8821");
    expect(parsed.poNumber).toBe("PO-2026-0001");
    expect(parsed.totalAmount).toBe("18500.00");

    const matchPassed = await runThreeWayMatch(opsUser, "inv-6001");
    expect(matchPassed.matchResult).toBe("PASSED");

    const matchVariance = await runThreeWayMatch(opsUser, "inv-6002");
    expect(matchVariance.matchResult).toBe("PRICE_VARIANCE");
  });
});
