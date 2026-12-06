import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { purchaseOrders } from "@/server/db/schema";
import { requireAuth } from "@/server/auth/guard";
import { AppError, handleRouteError, ok } from "@/server/http/response";
import { recordAudit } from "@/server/modules/audit/audit.service";

const ReviseSchema = z.object({
  notes: z.string().trim().min(2).max(400),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(req, "po:manage");
    const { id } = await context.params;
    const { notes } = ReviseSchema.parse(await req.json());

    const [po] = await db
      .select()
      .from(purchaseOrders)
      .where(and(eq(purchaseOrders.tenantId, session.tenantId), eq(purchaseOrders.id, id)));
    if (!po) throw new AppError(404, "NOT_FOUND", "Purchase order not found");

    const nextRevision = po.revision + 1;
    await db
      .update(purchaseOrders)
      .set({ revision: nextRevision, notes })
      .where(eq(purchaseOrders.id, id));

    await recordAudit({
      tenantId: session.tenantId,
      actorId: session.id,
      actorEmail: session.email,
      action: "PO_REVISED",
      entityType: "PURCHASE_ORDER",
      entityId: id,
      metadata: { revision: nextRevision, notes },
    });

    return ok({ id, revision: nextRevision, notes });
  } catch (err) {
    return handleRouteError(err);
  }
}
