import { NextRequest } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import {
  purchaseOrderItems,
  purchaseOrders,
  suppliers,
  warehouses,
} from "@/server/db/schema";
import { PurchaseOrderStatus } from "@/lib/contracts/enums";
import { multiplyMoney, roundMoney, sumMoney } from "@/lib/decimal";
import { requireAuth } from "@/server/auth/guard";
import { handleRouteError, ok } from "@/server/http/response";
import { makeDocNumber, makeId } from "@/server/modules/shared/doc-number";
import { recordAudit } from "@/server/modules/audit/audit.service";

const CreatePoSchema = z.object({
  supplierId: z.string().min(1),
  warehouseId: z.string().optional(),
  paymentTerms: z.string().default("NET30"),
  expectedDelivery: z.string().optional(),
  notes: z.string().max(400).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().nullable().optional(),
        description: z.string().min(2),
        quantityOrdered: z.number().positive(),
        unit: z.string().default("EA"),
        unitPrice: z.number().nonnegative(),
      })
    )
    .min(1),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req, "po:read");
    const [poRows, itemRows, supRows, whRows] = await Promise.all([
      db
        .select()
        .from(purchaseOrders)
        .where(eq(purchaseOrders.tenantId, session.tenantId))
        .orderBy(desc(purchaseOrders.createdAt)),
      db
        .select()
        .from(purchaseOrderItems)
        .where(eq(purchaseOrderItems.tenantId, session.tenantId)),
      db.select().from(suppliers).where(eq(suppliers.tenantId, session.tenantId)),
      db.select().from(warehouses).where(eq(warehouses.tenantId, session.tenantId)),
    ]);

    const supMap = new Map(supRows.map((s) => [s.id, s]));
    const whMap = new Map(whRows.map((w) => [w.id, w]));

    return ok(
      poRows.map((po) => ({
        ...po,
        supplierName: supMap.get(po.supplierId)?.name || po.supplierId,
        warehouseName: po.warehouseId ? whMap.get(po.warehouseId)?.name || po.warehouseId : "Unassigned",
        items: itemRows.filter((i) => i.purchaseOrderId === po.id),
      }))
    );
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(req, "po:manage");
    const body = CreatePoSchema.parse(await req.json());
    const existing = await db
      .select({ id: purchaseOrders.id })
      .from(purchaseOrders)
      .where(eq(purchaseOrders.tenantId, session.tenantId));

    const poId = makeId("po");
    const poNumber = makeDocNumber("PO", existing.length + 1);
    const computedItems = body.items.map((item) => ({
      id: makeId("poi"),
      tenantId: session.tenantId,
      purchaseOrderId: poId,
      productId: item.productId ?? null,
      description: item.description,
      quantityOrdered: roundMoney(item.quantityOrdered),
      quantityReceived: "0.00",
      unit: item.unit,
      unitPrice: roundMoney(item.unitPrice),
      lineTotal: multiplyMoney(item.quantityOrdered, item.unitPrice),
    }));
    const totalAmount = sumMoney(computedItems.map((i) => i.lineTotal));

    await db.insert(purchaseOrders).values({
      id: poId,
      tenantId: session.tenantId,
      poNumber,
      supplierId: body.supplierId,
      warehouseId: body.warehouseId ?? null,
      status: PurchaseOrderStatus.DRAFT,
      revision: 1,
      totalAmount,
      paymentTerms: body.paymentTerms,
      expectedDelivery: body.expectedDelivery ?? null,
      notes: body.notes ?? null,
      createdBy: session.id,
    });

    await db.insert(purchaseOrderItems).values(computedItems);

    await recordAudit({
      tenantId: session.tenantId,
      actorId: session.id,
      actorEmail: session.email,
      action: "PO_CREATED",
      entityType: "PURCHASE_ORDER",
      entityId: poId,
      metadata: { poNumber, totalAmount },
    });

    return ok({ id: poId, poNumber, totalAmount, status: PurchaseOrderStatus.DRAFT, items: computedItems }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
