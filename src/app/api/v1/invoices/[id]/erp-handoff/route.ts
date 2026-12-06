import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { invoices } from "@/server/db/schema";
import { InvoiceStatus } from "@/lib/contracts/enums";
import { requireAuth } from "@/server/auth/guard";
import { AppError, handleRouteError, ok } from "@/server/http/response";
import { recordAudit } from "@/server/modules/audit/audit.service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(req, "invoices:approve");
    const { id } = await context.params;
    const [inv] = await db
      .select()
      .from(invoices)
      .where(and(eq(invoices.tenantId, session.tenantId), eq(invoices.id, id)));
    if (!inv) throw new AppError(404, "NOT_FOUND", "Invoice not found");
    if (inv.status !== InvoiceStatus.APPROVED) {
      throw new AppError(400, "INVALID_STATE", "Only approved invoices can be handed off to ERP");
    }

    const erpReference = `ERP-AP-${Date.now().toString().slice(-6)}`;
    await db
      .update(invoices)
      .set({ status: InvoiceStatus.POSTED_TO_ERP, erpReference })
      .where(eq(invoices.id, id));

    await recordAudit({
      tenantId: session.tenantId,
      actorId: session.id,
      actorEmail: session.email,
      action: "INVOICE_ERP_HANDOFF",
      entityType: "INVOICE",
      entityId: id,
      metadata: { erpReference },
    });

    return ok({ id, status: InvoiceStatus.POSTED_TO_ERP, erpReference });
  } catch (err) {
    return handleRouteError(err);
  }
}
