import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import {
  purchaseOrderItems,
  purchaseOrders,
  quotationItems,
  quotations,
  requisitions,
  rfqItems,
  rfqs,
  warehouses,
} from "@/server/db/schema";
import {
  PurchaseOrderStatus,
  RequisitionStatus,
  RfqStatus,
} from "@/lib/contracts/enums";
import { requireAuth } from "@/server/auth/guard";
import { AppError, handleRouteError, ok } from "@/server/http/response";
import { makeDocNumber, makeId } from "@/server/modules/shared/doc-number";
import { recordAudit } from "@/server/modules/audit/audit.service";
import { createNotification } from "@/server/modules/notifications/notification.service";

const AwardSchema = z.object({
  quotationId: z.string().min(1),
  warehouseId: z.string().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(req, "rfqs:manage");
    const { id: rfqId } = await context.params;
    const body = AwardSchema.parse(await req.json());

    const [rfq] = await db
      .select()
      .from(rfqs)
      .where(and(eq(rfqs.tenantId, session.tenantId), eq(rfqs.id, rfqId)));
    if (!rfq) throw new AppError(404, "NOT_FOUND", "RFQ not found");

    const [quote] = await db
      .select()
      .from(quotations)
      .where(
        and(
          eq(quotations.tenantId, session.tenantId),
          eq(quotations.id, body.quotationId),
          eq(quotations.rfqId, rfqId)
        )
      );
    if (!quote) throw new AppError(404, "QUOTE_NOT_FOUND", "Quotation not found for RFQ");

    const [qItems, rItems, whRows, existingPos] = await Promise.all([
      db.select().from(quotationItems).where(eq(quotationItems.quotationId, quote.id)),
      db.select().from(rfqItems).where(eq(rfqItems.rfqId, rfqId)),
      db.select().from(warehouses).where(eq(warehouses.tenantId, session.tenantId)),
      db
        .select({ id: purchaseOrders.id })
        .from(purchaseOrders)
        .where(eq(purchaseOrders.tenantId, session.tenantId)),
    ]);

    const rfqItemMap = new Map(rItems.map((ri) => [ri.id, ri]));

    await db
      .update(rfqs)
      .set({
        status: RfqStatus.AWARDED,
        awardedSupplierId: quote.supplierId,
        awardedQuotationId: quote.id,
      })
      .where(eq(rfqs.id, rfqId));

    await db
      .update(quotations)
      .set({ status: "AWARDED" })
      .where(eq(quotations.id, quote.id));

    if (rfq.requisitionId) {
      await db
        .update(requisitions)
        .set({ status: RequisitionStatus.CONVERTED, updatedAt: new Date() })
        .where(eq(requisitions.id, rfq.requisitionId));
    }

    const poId = makeId("po");
    const poNumber = makeDocNumber("PO", existingPos.length + 1);
    const expectedDelivery = new Date(
      Date.now() + quote.deliveryDays * 86400_000
    )
      .toISOString()
      .slice(0, 10);

    await db.insert(purchaseOrders).values({
      id: poId,
      tenantId: session.tenantId,
      poNumber,
      requisitionId: rfq.requisitionId,
      rfqId,
      supplierId: quote.supplierId,
      warehouseId: body.warehouseId || whRows[0]?.id || null,
      status: PurchaseOrderStatus.DRAFT,
      revision: 1,
      totalAmount: quote.totalAmount,
      paymentTerms: quote.paymentTerms,
      expectedDelivery,
      notes: `Generated from ${rfq.rfqNumber} / ${quote.quoteNumber}`,
      createdBy: session.id,
    });

    await db.insert(purchaseOrderItems).values(
      qItems.map((qi) => {
        const linked = qi.rfqItemId ? rfqItemMap.get(qi.rfqItemId) : undefined;
        return {
          id: makeId("poi"),
          tenantId: session.tenantId,
          purchaseOrderId: poId,
          productId: linked?.productId ?? null,
          description: qi.description,
          quantityOrdered: qi.quantity,
          quantityReceived: "0.00",
          unit: linked?.unit || "EA",
          unitPrice: qi.unitPrice,
          lineTotal: qi.lineTotal,
        };
      })
    );

    await createNotification({
      tenantId: session.tenantId,
      title: `RFQ Awarded: ${poNumber} created`,
      body: `${rfq.rfqNumber} awarded to quote ${quote.quoteNumber} ($${quote.totalAmount}). Draft PO ready for approval.`,
      category: "PROCUREMENT",
    });

    await recordAudit({
      tenantId: session.tenantId,
      actorId: session.id,
      actorEmail: session.email,
      action: "RFQ_AWARDED",
      entityType: "RFQ",
      entityId: rfqId,
      metadata: { quotationId: quote.id, poId, poNumber },
    });

    return ok({ rfqId, status: RfqStatus.AWARDED, purchaseOrderId: poId, poNumber }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
