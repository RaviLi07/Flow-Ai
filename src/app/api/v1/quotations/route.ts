import { NextRequest } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { quotationItems, quotations, rfqs, suppliers } from "@/server/db/schema";
import { requireAuth } from "@/server/auth/guard";
import { handleRouteError, ok } from "@/server/http/response";

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req, "rfqs:read");
    const [qRows, itemRows, rfqRows, supRows] = await Promise.all([
      db
        .select()
        .from(quotations)
        .where(eq(quotations.tenantId, session.tenantId))
        .orderBy(desc(quotations.createdAt)),
      db.select().from(quotationItems).where(eq(quotationItems.tenantId, session.tenantId)),
      db.select().from(rfqs).where(eq(rfqs.tenantId, session.tenantId)),
      db.select().from(suppliers).where(eq(suppliers.tenantId, session.tenantId)),
    ]);

    const rfqMap = new Map(rfqRows.map((r) => [r.id, r]));
    const supMap = new Map(supRows.map((s) => [s.id, s]));

    return ok(
      qRows.map((q) => ({
        ...q,
        rfqNumber: rfqMap.get(q.rfqId)?.rfqNumber || q.rfqId,
        rfqTitle: rfqMap.get(q.rfqId)?.title || "",
        supplierName: supMap.get(q.supplierId)?.name || q.supplierId,
        items: itemRows.filter((i) => i.quotationId === q.id),
      }))
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
