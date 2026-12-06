import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { rfqs } from "@/server/db/schema";
import { RfqStatus } from "@/lib/contracts/enums";
import { requireAuth } from "@/server/auth/guard";
import { AppError, handleRouteError, ok } from "@/server/http/response";
import { recordAudit } from "@/server/modules/audit/audit.service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(req, "rfqs:manage");
    const { id } = await context.params;
    const [rfq] = await db
      .select()
      .from(rfqs)
      .where(and(eq(rfqs.tenantId, session.tenantId), eq(rfqs.id, id)));

    if (!rfq) throw new AppError(404, "NOT_FOUND", "RFQ not found");

    await db.update(rfqs).set({ status: RfqStatus.PUBLISHED }).where(eq(rfqs.id, id));
    await recordAudit({
      tenantId: session.tenantId,
      actorId: session.id,
      actorEmail: session.email,
      action: "RFQ_PUBLISHED",
      entityType: "RFQ",
      entityId: id,
    });

    return ok({ id, status: RfqStatus.PUBLISHED });
  } catch (err) {
    return handleRouteError(err);
  }
}
