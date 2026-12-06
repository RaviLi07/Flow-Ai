import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { purchaseOrders } from "@/server/db/schema";
import { PurchaseOrderStatus } from "@/lib/contracts/enums";
import { requireAuth } from "@/server/auth/guard";
import { AppError, handleRouteError, ok } from "@/server/http/response";
import { recordAudit } from "@/server/modules/audit/audit.service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(req, "po:acknowledge");
    const { id } = await context.params;
    const [po] = await db
      .select()
      .from(purchaseOrders)
      .where(and(eq(purchaseOrders.tenantId, session.tenantId), eq(purchaseOrders.id, id)));
    if (!po) throw new AppError(404, "NOT_FOUND", "Purchase order not found");

    await db
      .update(purchaseOrders)
      .set({ status: PurchaseOrderStatus.ACKNOWLEDGED, acknowledgedAt: new Date() })
      .where(eq(purchaseOrders.id, id));

    await recordAudit({
      tenantId: session.tenantId,
      actorId: session.id,
      actorEmail: session.email,
      action: "PO_ACKNOWLEDGED",
      entityType: "PURCHASE_ORDER",
      entityId: id,
    });

    return ok({ id, status: PurchaseOrderStatus.ACKNOWLEDGED });
  } catch (err) {
    return handleRouteError(err);
  }
}
