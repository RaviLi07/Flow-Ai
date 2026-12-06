import { NextRequest } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import {
  invoiceItems,
  invoices,
  purchaseOrders,
  suppliers,
} from "@/server/db/schema";
import { InvoiceStatus, MatchResult } from "@/lib/contracts/enums";
import { multiplyMoney, roundMoney, sumMoney, toDecimal } from "@/lib/decimal";
import { requireAuth } from "@/server/auth/guard";
import { AppError, handleRouteError, ok } from "@/server/http/response";
import { makeId } from "@/server/modules/shared/doc-number";
import { recordAudit } from "@/server/modules/audit/audit.service";

const CreateInvoiceSchema = z.object({
  invoiceNumber: z.string().trim().min(3).max(60),
  purchaseOrderId: z.string().min(1),
  invoiceDate: z.string().min(8),
  dueDate: z.string().min(8),
  taxAmount: z.number().nonnegative().default(0),
  items: z
    .array(
      z.object({
        description: z.string().min(2),
        quantity: z.number().positive(),
        unitPrice: z.number().nonnegative(),
      })
    )
    .min(1),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req, "invoices:read");
    const [invRows, itemRows, poRows, supRows] = await Promise.all([
      db
        .select()
        .from(invoices)
        .where(eq(invoices.tenantId, session.tenantId))
        .orderBy(desc(invoices.createdAt)),
      db.select().from(invoiceItems).where(eq(invoiceItems.tenantId, session.tenantId)),
      db.select().from(purchaseOrders).where(eq(purchaseOrders.tenantId, session.tenantId)),
      db.select().from(suppliers).where(eq(suppliers.tenantId, session.tenantId)),
    ]);

    const poMap = new Map(poRows.map((p) => [p.id, p]));
    const supMap = new Map(supRows.map((s) => [s.id, s]));

    return ok(
      invRows.map((inv) => ({
        ...inv,
        poNumber: poMap.get(inv.purchaseOrderId)?.poNumber || inv.purchaseOrderId,
        poTotalAmount: poMap.get(inv.purchaseOrderId)?.totalAmount || "0.00",
        supplierName: supMap.get(inv.supplierId)?.name || inv.supplierId,
        items: itemRows.filter((i) => i.invoiceId === inv.id),
      }))
    );
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(req, "invoices:manage");
    const body = CreateInvoiceSchema.parse(await req.json());

    const [po] = await db
      .select()
      .from(purchaseOrders)
      .where(
        and(
          eq(purchaseOrders.tenantId, session.tenantId),
          eq(purchaseOrders.id, body.purchaseOrderId)
        )
      );
    if (!po) throw new AppError(404, "PO_NOT_FOUND", "Purchase order not found");

    const invId = makeId("inv");
    const computedItems = body.items.map((item) => ({
      id: makeId("invi"),
      tenantId: session.tenantId,
      invoiceId: invId,
      description: item.description,
      quantity: roundMoney(item.quantity),
      unitPrice: roundMoney(item.unitPrice),
      lineTotal: multiplyMoney(item.quantity, item.unitPrice),
    }));

    const subtotal = sumMoney(computedItems.map((i) => i.lineTotal));
    const taxAmount = roundMoney(body.taxAmount);
    const totalAmount = roundMoney(toDecimal(subtotal).plus(toDecimal(taxAmount)));

    await db.insert(invoices).values({
      id: invId,
      tenantId: session.tenantId,
      invoiceNumber: body.invoiceNumber,
      purchaseOrderId: po.id,
      supplierId: po.supplierId,
      invoiceDate: body.invoiceDate,
      dueDate: body.dueDate,
      subtotal,
      taxAmount,
      totalAmount,
      status: InvoiceStatus.DRAFT,
      matchResult: MatchResult.PENDING,
      createdBy: session.id,
    });

    await db.insert(invoiceItems).values(computedItems);

    await recordAudit({
      tenantId: session.tenantId,
      actorId: session.id,
      actorEmail: session.email,
      action: "INVOICE_CREATED",
      entityType: "INVOICE",
      entityId: invId,
      metadata: { invoiceNumber: body.invoiceNumber, totalAmount },
    });

    return ok({ id: invId, invoiceNumber: body.invoiceNumber, totalAmount, status: InvoiceStatus.DRAFT }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
