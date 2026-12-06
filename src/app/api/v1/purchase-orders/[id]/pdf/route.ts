import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import {
  purchaseOrderItems,
  purchaseOrders,
  suppliers,
  tenants,
} from "@/server/db/schema";
import { requireAuth } from "@/server/auth/guard";
import { AppError, handleRouteError } from "@/server/http/response";
import { generatePurchaseOrderPdf } from "@/server/modules/purchase-orders/po-pdf";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(req, "po:read");
    const { id } = await context.params;

    const [po] = await db
      .select()
      .from(purchaseOrders)
      .where(and(eq(purchaseOrders.tenantId, session.tenantId), eq(purchaseOrders.id, id)));
    if (!po) throw new AppError(404, "NOT_FOUND", "Purchase order not found");

    const [items, [supplier], [tenant]] = await Promise.all([
      db.select().from(purchaseOrderItems).where(eq(purchaseOrderItems.purchaseOrderId, po.id)),
      db.select().from(suppliers).where(eq(suppliers.id, po.supplierId)),
      db.select().from(tenants).where(eq(tenants.id, session.tenantId)),
    ]);

    const pdfBuffer = await generatePurchaseOrderPdf({
      poNumber: po.poNumber,
      revision: po.revision,
      status: po.status,
      companyName: tenant?.name || "ProcureFlow Enterprise",
      companyAddress: tenant?.address || "",
      supplierName: supplier?.name || po.supplierId,
      supplierEmail: supplier?.email || "",
      paymentTerms: po.paymentTerms,
      expectedDelivery: po.expectedDelivery || "TBD",
      totalAmount: po.totalAmount,
      notes: po.notes,
      items: items.map((i) => ({
        description: i.description,
        quantityOrdered: i.quantityOrdered,
        unit: i.unit,
        unitPrice: i.unitPrice,
        lineTotal: i.lineTotal,
      })),
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${po.poNumber}.pdf"`,
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
