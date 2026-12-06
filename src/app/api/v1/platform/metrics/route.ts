import { NextRequest } from "next/server";
import { db } from "@/server/db/client";
import { invoices, purchaseOrders, requisitions, tenants, users } from "@/server/db/schema";
import { requireAuth } from "@/server/auth/guard";
import { handleRouteError, ok } from "@/server/http/response";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req, "platform:manage");
    const [tenantRows, userRows, prRows, poRows, invRows] = await Promise.all([
      db.select().from(tenants),
      db.select({ id: users.id, tenantId: users.tenantId }).from(users),
      db.select({ id: requisitions.id }).from(requisitions),
      db.select({ id: purchaseOrders.id, totalAmount: purchaseOrders.totalAmount }).from(purchaseOrders),
      db.select({ id: invoices.id }).from(invoices),
    ]);

    const totalGmv = poRows.reduce((sum, p) => sum + Number(p.totalAmount), 0).toFixed(2);
    return ok({
      totalTenants: tenantRows.length,
      activeTenants: tenantRows.filter((t) => t.status === "ACTIVE").length,
      totalUsers: userRows.length,
      totalRequisitions: prRows.length,
      totalPurchaseOrders: poRows.length,
      totalInvoices: invRows.length,
      totalPoVolumeUsd: totalGmv,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
