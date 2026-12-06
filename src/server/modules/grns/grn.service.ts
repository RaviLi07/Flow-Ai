import { and, desc, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import {
  grnItems,
  grns,
  purchaseOrderItems,
  purchaseOrders,
} from "@/server/db/schema";
import {
  GrnStatus,
  InventoryMovementType,
  PurchaseOrderStatus,
} from "@/lib/contracts/enums";
import { roundMoney, toDecimal } from "@/lib/decimal";
import { AppError } from "@/server/http/response";
import { makeDocNumber, makeId } from "@/server/modules/shared/doc-number";
import { applyStockMovement } from "@/server/modules/inventory/inventory.service";
import { recordAudit } from "@/server/modules/audit/audit.service";
import { SessionUser } from "@/lib/contracts/api";

export async function listGrns(tenantId: string) {
  const [rows, items, pos] = await Promise.all([
    db
      .select()
      .from(grns)
      .where(eq(grns.tenantId, tenantId))
      .orderBy(desc(grns.createdAt)),
    db.select().from(grnItems).where(eq(grnItems.tenantId, tenantId)),
    db.select().from(purchaseOrders).where(eq(purchaseOrders.tenantId, tenantId)),
  ]);
  const poMap = new Map(pos.map((p) => [p.id, p]));
  return rows.map((g) => ({
    ...g,
    poNumber: poMap.get(g.purchaseOrderId)?.poNumber || g.purchaseOrderId,
    items: items.filter((i) => i.grnId === g.id),
  }));
}

export async function createGrn(
  user: SessionUser,
  input: {
    purchaseOrderId: string;
    warehouseId: string;
    deliveryNoteRef?: string;
    notes?: string;
    items: Array<{
      purchaseOrderItemId?: string;
      productId?: string | null;
      description: string;
      quantityReceived: number;
      quantityRejected?: number;
    }>;
  }
) {
  const [po] = await db
    .select()
    .from(purchaseOrders)
    .where(
      and(
        eq(purchaseOrders.tenantId, user.tenantId),
        eq(purchaseOrders.id, input.purchaseOrderId)
      )
    );

  if (!po) {
    throw new AppError(404, "NOT_FOUND", "Purchase order not found");
  }
  if (!input.items.length) {
    throw new AppError(400, "EMPTY_ITEMS", "GRN requires at least one item");
  }

  const existing = await db
    .select({ id: grns.id })
    .from(grns)
    .where(eq(grns.tenantId, user.tenantId));

  const grnId = makeId("grn");
  const grnNumber = makeDocNumber("GRN", existing.length + 1);

  await db.insert(grns).values({
    id: grnId,
    tenantId: user.tenantId,
    grnNumber,
    purchaseOrderId: po.id,
    warehouseId: input.warehouseId,
    receivedBy: user.id,
    status: GrnStatus.DRAFT,
    deliveryNoteRef: input.deliveryNoteRef ?? null,
    notes: input.notes ?? null,
  });

  const itemRows = input.items.map((item) => ({
    id: makeId("grni"),
    tenantId: user.tenantId,
    grnId,
    purchaseOrderItemId: item.purchaseOrderItemId ?? null,
    productId: item.productId ?? null,
    description: item.description,
    quantityReceived: roundMoney(item.quantityReceived),
    quantityRejected: roundMoney(item.quantityRejected ?? 0),
  }));

  await db.insert(grnItems).values(itemRows);

  return { id: grnId, grnNumber, status: GrnStatus.DRAFT, items: itemRows };
}

export async function postGrn(user: SessionUser, grnId: string) {
  const [grn] = await db
    .select()
    .from(grns)
    .where(and(eq(grns.tenantId, user.tenantId), eq(grns.id, grnId)));

  if (!grn) {
    throw new AppError(404, "NOT_FOUND", "GRN not found");
  }
  if (grn.status === GrnStatus.POSTED) {
    throw new AppError(400, "ALREADY_POSTED", "GRN is already posted");
  }

  const items = await db
    .select()
    .from(grnItems)
    .where(and(eq(grnItems.tenantId, user.tenantId), eq(grnItems.grnId, grn.id)));

  for (const item of items) {
    const qty = Number(item.quantityReceived);
    if (item.productId && qty > 0) {
      await applyStockMovement({
        tenantId: user.tenantId,
        warehouseId: grn.warehouseId,
        productId: item.productId,
        delta: qty,
        movementType: InventoryMovementType.RECEIPT,
        referenceType: "GRN",
        referenceId: grn.id,
        notes: `Posted ${grn.grnNumber}`,
        actorId: user.id,
      });
    }

    if (item.purchaseOrderItemId) {
      const [poItem] = await db
        .select()
        .from(purchaseOrderItems)
        .where(eq(purchaseOrderItems.id, item.purchaseOrderItemId));
      if (poItem) {
        const nextReceived = roundMoney(
          toDecimal(poItem.quantityReceived).plus(toDecimal(item.quantityReceived))
        );
        await db
          .update(purchaseOrderItems)
          .set({ quantityReceived: nextReceived })
          .where(eq(purchaseOrderItems.id, poItem.id));
      }
    }
  }

  await db
    .update(grns)
    .set({ status: GrnStatus.POSTED, postedAt: new Date() })
    .where(eq(grns.id, grn.id));

  // Recompute PO receipt status
  const poItems = await db
    .select()
    .from(purchaseOrderItems)
    .where(eq(purchaseOrderItems.purchaseOrderId, grn.purchaseOrderId));

  const allReceived =
    poItems.length > 0 &&
    poItems.every((i) => toDecimal(i.quantityReceived).gte(toDecimal(i.quantityOrdered)));
  const anyReceived = poItems.some((i) => toDecimal(i.quantityReceived).gt(0));

  const nextPoStatus = allReceived
    ? PurchaseOrderStatus.RECEIVED
    : anyReceived
      ? PurchaseOrderStatus.PARTIALLY_RECEIVED
      : PurchaseOrderStatus.ISSUED;

  await db
    .update(purchaseOrders)
    .set({ status: nextPoStatus })
    .where(eq(purchaseOrders.id, grn.purchaseOrderId));

  await recordAudit({
    tenantId: user.tenantId,
    actorId: user.id,
    actorEmail: user.email,
    action: "GRN_POSTED",
    entityType: "GRN",
    entityId: grn.id,
    metadata: { grnNumber: grn.grnNumber, nextPoStatus },
  });

  return { id: grn.id, status: GrnStatus.POSTED, purchaseOrderStatus: nextPoStatus };
}
