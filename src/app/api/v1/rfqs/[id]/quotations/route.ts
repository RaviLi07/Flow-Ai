import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { quotationItems, quotations, rfqs } from "@/server/db/schema";
import { multiplyMoney, roundMoney, sumMoney } from "@/lib/decimal";
import { requireAuth } from "@/server/auth/guard";
import { AppError, handleRouteError, ok } from "@/server/http/response";
import { makeDocNumber, makeId } from "@/server/modules/shared/doc-number";
import { recordAudit } from "@/server/modules/audit/audit.service";

const CreateQuoteSchema = z.object({
  supplierId: z.string().min(1),
  deliveryDays: z.number().int().positive().default(14),
  paymentTerms: z.string().default("NET30"),
  notes: z.string().max(400).optional(),
  items: z
    .array(
      z.object({
        rfqItemId: z.string().nullable().optional(),
        description: z.string().min(2),
        quantity: z.number().positive(),
        unitPrice: z.number().nonnegative(),
      })
    )
    .min(1),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(req, "quotations:write");
    const { id: rfqId } = await context.params;
    const [rfq] = await db
      .select()
      .from(rfqs)
      .where(and(eq(rfqs.tenantId, session.tenantId), eq(rfqs.id, rfqId)));
    if (!rfq) throw new AppError(404, "NOT_FOUND", "RFQ not found");

    const body = CreateQuoteSchema.parse(await req.json());
    const existing = await db
      .select({ id: quotations.id })
      .from(quotations)
      .where(eq(quotations.tenantId, session.tenantId));

    const quoteId = makeId("qt");
    const quoteNumber = makeDocNumber("QT", existing.length + 1);
    const computedItems = body.items.map((item) => ({
      id: makeId("qti"),
      tenantId: session.tenantId,
      quotationId: quoteId,
      rfqItemId: item.rfqItemId ?? null,
      description: item.description,
      quantity: roundMoney(item.quantity),
      unitPrice: roundMoney(item.unitPrice),
      lineTotal: multiplyMoney(item.quantity, item.unitPrice),
    }));
    const totalAmount = sumMoney(computedItems.map((i) => i.lineTotal));

    await db.insert(quotations).values({
      id: quoteId,
      tenantId: session.tenantId,
      quoteNumber,
      rfqId,
      supplierId: body.supplierId,
      totalAmount,
      deliveryDays: body.deliveryDays,
      paymentTerms: body.paymentTerms,
      notes: body.notes ?? null,
      status: "SUBMITTED",
    });

    await db.insert(quotationItems).values(computedItems);

    await recordAudit({
      tenantId: session.tenantId,
      actorId: session.id,
      actorEmail: session.email,
      action: "QUOTATION_SUBMITTED",
      entityType: "QUOTATION",
      entityId: quoteId,
      metadata: { rfqId, quoteNumber, totalAmount },
    });

    return ok({ id: quoteId, quoteNumber, totalAmount, items: computedItems }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
