import { and, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import {
  grnItems,
  grns,
  invoiceItems,
  invoices,
  purchaseOrderItems,
  purchaseOrders,
} from "@/server/db/schema";
import { GrnStatus, InvoiceStatus, MatchResult } from "@/lib/contracts/enums";
import { percentDiff, roundMoney, toDecimal } from "@/lib/decimal";
import { AppError } from "@/server/http/response";
import { recordAudit } from "@/server/modules/audit/audit.service";
import { SessionUser } from "@/lib/contracts/api";

const PRICE_TOLERANCE_PCT = 2.0;

export async function runThreeWayMatch(user: SessionUser, invoiceId: string) {
  const [inv] = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.tenantId, user.tenantId), eq(invoices.id, invoiceId)));

  if (!inv) {
    throw new AppError(404, "NOT_FOUND", "Invoice not found");
  }

  const [po] = await db
    .select()
    .from(purchaseOrders)
    .where(
      and(
        eq(purchaseOrders.tenantId, user.tenantId),
        eq(purchaseOrders.id, inv.purchaseOrderId)
      )
    );

  if (!po) {
    throw new AppError(404, "PO_NOT_FOUND", "Linked purchase order not found");
  }

  const [postedGrns, poLineItems, invLineItems] = await Promise.all([
    db
      .select()
      .from(grns)
      .where(
        and(
          eq(grns.tenantId, user.tenantId),
          eq(grns.purchaseOrderId, po.id),
          eq(grns.status, GrnStatus.POSTED)
        )
      ),
    db
      .select()
      .from(purchaseOrderItems)
      .where(eq(purchaseOrderItems.purchaseOrderId, po.id)),
    db
      .select()
      .from(invoiceItems)
      .where(eq(invoiceItems.invoiceId, inv.id)),
  ]);

  let result = MatchResult.PASSED;
  let status = InvoiceStatus.MATCHED;
  const notes: string[] = [];

  if (postedGrns.length === 0) {
    result = MatchResult.MISSING_GRN;
    status = InvoiceStatus.DISCREPANCY;
    notes.push(`No posted GRN found for ${po.poNumber}`);
  } else {
    const grnIds = new Set(postedGrns.map((g) => g.id));
    const allGrnItems = await db
      .select()
      .from(grnItems)
      .where(eq(grnItems.tenantId, user.tenantId));
    const receivedQty = allGrnItems
      .filter((gi) => grnIds.has(gi.grnId))
      .reduce((acc, gi) => acc.plus(toDecimal(gi.quantityReceived)), toDecimal(0));

    const invoicedQty = invLineItems.reduce(
      (acc, ii) => acc.plus(toDecimal(ii.quantity)),
      toDecimal(0)
    );
    const orderedQty = poLineItems.reduce(
      (acc, pi) => acc.plus(toDecimal(pi.quantityOrdered)),
      toDecimal(0)
    );

    if (invoicedQty.gt(receivedQty)) {
      result = MatchResult.QTY_VARIANCE;
      status = InvoiceStatus.DISCREPANCY;
      notes.push(
        `Invoiced qty (${roundMoney(invoicedQty)}) exceeds received qty (${roundMoney(receivedQty)}, PO ordered: ${roundMoney(orderedQty)})`
      );
    }

    const priceVariancePct = percentDiff(inv.subtotal, po.totalAmount);
    if (priceVariancePct > PRICE_TOLERANCE_PCT) {
      result = MatchResult.PRICE_VARIANCE;
      status = InvoiceStatus.DISCREPANCY;
      notes.push(
        `Subtotal variance ${priceVariancePct}% exceeds ${PRICE_TOLERANCE_PCT}% tolerance (Invoice $${inv.subtotal} vs PO $${po.totalAmount})`
      );
    }

    if (notes.length === 0) {
      notes.push(
        `3-Way Match passed: PO ($${po.totalAmount}), Received (${roundMoney(receivedQty)} units), Invoice ($${inv.subtotal})`
      );
    }
  }

  const matchNotes = notes.join("; ");

  await db
    .update(invoices)
    .set({ status, matchResult: result, matchNotes })
    .where(eq(invoices.id, inv.id));

  await recordAudit({
    tenantId: user.tenantId,
    actorId: user.id,
    actorEmail: user.email,
    action: "INVOICE_THREE_WAY_MATCH",
    entityType: "INVOICE",
    entityId: inv.id,
    metadata: { matchResult: result, status, matchNotes },
  });

  return { id: inv.id, status, matchResult: result, matchNotes };
}
