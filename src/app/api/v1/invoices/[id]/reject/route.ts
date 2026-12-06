import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { invoices } from "@/server/db/schema";
import { InvoiceStatus } from "@/lib/contracts/enums";
import { requireAuth } from "@/server/auth/guard";
import { AppError, handleRouteError, ok } from "@/server/http/response";
import { recordAudit } from "@/server/modules/audit/audit.service";

const RejectSchema = z.object({
  reason: z.string().trim().min(2).max(300).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(req, "invoices:approve");
    const { id } = await context.params;
    const body = RejectSchema.parse(await req.json().catch(() => ({})));
    const [inv] = await db
      .select()
      .from(invoices)
      .where(and(eq(invoices.tenantId, session.tenantId), eq(invoices.id, id)));
    if (!inv) throw new AppError(404, "NOT_FOUND", "Invoice not found");

    await db
      .update(invoices)
      .set({
        status: InvoiceStatus.REJECTED,
        matchNotes: body.reason || inv.matchNotes,
      })
      .where(eq(invoices.id, id));

    await recordAudit({
      tenantId: session.tenantId,
      actorId: session.id,
      actorEmail: session.email,
      action: "INVOICE_REJECTED",
      entityType: "INVOICE",
      entityId: id,
      metadata: { reason: body.reason },
    });

    return ok({ id, status: InvoiceStatus.REJECTED });
  } catch (err) {
    return handleRouteError(err);
  }
}
