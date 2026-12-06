import { and, desc, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import {
  inventoryBalances,
  inventoryLedger,
  inventoryTransfers,
  products,
  warehouses,
} from "@/server/db/schema";
import { InventoryMovementType } from "@/lib/contracts/enums";
import { roundMoney, toDecimal } from "@/lib/decimal";
import { AppError } from "@/server/http/response";
import { makeDocNumber, makeId } from "@/server/modules/shared/doc-number";
import { recordAudit } from "@/server/modules/audit/audit.service";
import { SessionUser } from "@/lib/contracts/api";

export async function applyStockMovement(params: {
  tenantId: string;
  warehouseId: string;
  productId: string;
  delta: number;
  movementType: InventoryMovementType;
  referenceType: string;
  referenceId: string;
  notes?: string;
  actorId: string;
}) {
  const [existing] = await db
    .select()
    .from(inventoryBalances)
    .where(
      and(
        eq(inventoryBalances.tenantId, params.tenantId),
        eq(inventoryBalances.warehouseId, params.warehouseId),
        eq(inventoryBalances.productId, params.productId)
      )
    );

  const currentQty = toDecimal(existing?.quantityOnHand || 0);
  const nextQty = currentQty.plus(toDecimal(params.delta));
  if (nextQty.isNegative()) {
    throw new AppError(
      400,
      "INSUFFICIENT_STOCK",
      `Movement would reduce stock below zero (current: ${roundMoney(currentQty)})`
    );
  }

  if (existing) {
    await db
      .update(inventoryBalances)
      .set({ quantityOnHand: roundMoney(nextQty), updatedAt: new Date() })
      .where(eq(inventoryBalances.id, existing.id));
  } else {
    await db.insert(inventoryBalances).values({
      id: makeId("inv"),
      tenantId: params.tenantId,
      warehouseId: params.warehouseId,
      productId: params.productId,
      quantityOnHand: roundMoney(nextQty),
      quantityReserved: "0.00",
    });
  }

  await db.insert(inventoryLedger).values({
    id: makeId("led"),
    tenantId: params.tenantId,
    warehouseId: params.warehouseId,
    productId: params.productId,
    movementType: params.movementType,
    quantityDelta: roundMoney(params.delta),
    referenceType: params.referenceType,
    referenceId: params.referenceId,
    notes: params.notes ?? null,
    createdBy: params.actorId,
  });

  return roundMoney(nextQty);
}

export async function listInventoryBalances(tenantId: string) {
  const [balances, prodRows, whRows] = await Promise.all([
    db.select().from(inventoryBalances).where(eq(inventoryBalances.tenantId, tenantId)),
    db.select().from(products).where(eq(products.tenantId, tenantId)),
    db.select().from(warehouses).where(eq(warehouses.tenantId, tenantId)),
  ]);

  const prodMap = new Map(prodRows.map((p) => [p.id, p]));
  const whMap = new Map(whRows.map((w) => [w.id, w]));

  return balances.map((b) => {
    const product = prodMap.get(b.productId);
    const warehouse = whMap.get(b.warehouseId);
    const onHand = Number(b.quantityOnHand);
    const reorderPoint = product?.reorderPoint ?? 0;
    return {
      ...b,
      sku: product?.sku || b.productId,
      productName: product?.name || b.productId,
      unit: product?.unit || "EA",
      standardPrice: product?.standardPrice || "0.00",
      reorderPoint,
      warehouseCode: warehouse?.code || b.warehouseId,
      warehouseName: warehouse?.name || b.warehouseId,
      belowReorderPoint: onHand <= reorderPoint,
      stockValue: roundMoney(toDecimal(b.quantityOnHand).times(toDecimal(product?.standardPrice || 0))),
    };
  });
}

export async function getReorderAlerts(tenantId: string) {
  const balances = await listInventoryBalances(tenantId);
  return balances
    .filter((b) => b.belowReorderPoint)
    .map((b) => ({
      ...b,
      suggestedReorderQty: Math.max(b.reorderPoint * 2 - Math.floor(Number(b.quantityOnHand)), b.reorderPoint),
    }));
}

export async function listInventoryLedger(tenantId: string, limit = 100) {
  const [entries, prodRows, whRows] = await Promise.all([
    db
      .select()
      .from(inventoryLedger)
      .where(eq(inventoryLedger.tenantId, tenantId))
      .orderBy(desc(inventoryLedger.createdAt))
      .limit(limit),
    db.select().from(products).where(eq(products.tenantId, tenantId)),
    db.select().from(warehouses).where(eq(warehouses.tenantId, tenantId)),
  ]);

  const prodMap = new Map(prodRows.map((p) => [p.id, p]));
  const whMap = new Map(whRows.map((w) => [w.id, w]));

  return entries.map((e) => ({
    ...e,
    sku: prodMap.get(e.productId)?.sku || e.productId,
    productName: prodMap.get(e.productId)?.name || e.productId,
    warehouseName: whMap.get(e.warehouseId)?.name || e.warehouseId,
  }));
}

export async function executeStockTransfer(
  user: SessionUser,
  input: {
    fromWarehouseId: string;
    toWarehouseId: string;
    productId: string;
    quantity: number;
    notes?: string;
  }
) {
  if (input.fromWarehouseId === input.toWarehouseId) {
    throw new AppError(400, "INVALID_TRANSFER", "Source and destination warehouses must differ");
  }
  if (input.quantity <= 0) {
    throw new AppError(400, "INVALID_QTY", "Transfer quantity must be positive");
  }

  const existing = await db
    .select({ id: inventoryTransfers.id })
    .from(inventoryTransfers)
    .where(eq(inventoryTransfers.tenantId, user.tenantId));

  const transferId = makeId("trf");
  const transferNumber = makeDocNumber("TRF", existing.length + 1);

  await applyStockMovement({
    tenantId: user.tenantId,
    warehouseId: input.fromWarehouseId,
    productId: input.productId,
    delta: -input.quantity,
    movementType: InventoryMovementType.TRANSFER_OUT,
    referenceType: "TRANSFER",
    referenceId: transferId,
    notes: input.notes || `Transfer out ${transferNumber}`,
    actorId: user.id,
  });

  await applyStockMovement({
    tenantId: user.tenantId,
    warehouseId: input.toWarehouseId,
    productId: input.productId,
    delta: input.quantity,
    movementType: InventoryMovementType.TRANSFER_IN,
    referenceType: "TRANSFER",
    referenceId: transferId,
    notes: input.notes || `Transfer in ${transferNumber}`,
    actorId: user.id,
  });

  await db.insert(inventoryTransfers).values({
    id: transferId,
    tenantId: user.tenantId,
    transferNumber,
    fromWarehouseId: input.fromWarehouseId,
    toWarehouseId: input.toWarehouseId,
    productId: input.productId,
    quantity: roundMoney(input.quantity),
    status: "COMPLETED",
    notes: input.notes ?? null,
    createdBy: user.id,
  });

  await recordAudit({
    tenantId: user.tenantId,
    actorId: user.id,
    actorEmail: user.email,
    action: "INVENTORY_TRANSFER",
    entityType: "TRANSFER",
    entityId: transferId,
    metadata: { transferNumber, ...input },
  });

  return { id: transferId, transferNumber, status: "COMPLETED" };
}
