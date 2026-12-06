import { NextRequest } from "next/server";
import { z } from "zod";
import { InventoryMovementType } from "@/lib/contracts/enums";
import { requireAuth } from "@/server/auth/guard";
import { applyStockMovement } from "@/server/modules/inventory/inventory.service";
import { handleRouteError, ok } from "@/server/http/response";
import { makeId } from "@/server/modules/shared/doc-number";
import { recordAudit } from "@/server/modules/audit/audit.service";

const AdjustSchema = z.object({
  warehouseId: z.string().min(1),
  productId: z.string().min(1),
  quantityDelta: z.number().refine((v) => v !== 0, "Delta cannot be zero"),
  notes: z.string().trim().min(2).max(240),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(req, "inventory:manage");
    const body = AdjustSchema.parse(await req.json());
    const adjId = makeId("adj");
    const nextQty = await applyStockMovement({
      tenantId: session.tenantId,
      warehouseId: body.warehouseId,
      productId: body.productId,
      delta: body.quantityDelta,
      movementType:
        body.quantityDelta > 0
          ? InventoryMovementType.ADJUSTMENT_IN
          : InventoryMovementType.ADJUSTMENT_OUT,
      referenceType: "ADJUSTMENT",
      referenceId: adjId,
      notes: body.notes,
      actorId: session.id,
    });

    await recordAudit({
      tenantId: session.tenantId,
      actorId: session.id,
      actorEmail: session.email,
      action: "INVENTORY_ADJUSTED",
      entityType: "INVENTORY",
      entityId: adjId,
      metadata: { ...body, nextQty },
    });

    return ok({ id: adjId, quantityOnHand: nextQty }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
