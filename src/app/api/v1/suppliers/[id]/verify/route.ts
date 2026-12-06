import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { suppliers } from "@/server/db/schema";
import { SupplierStatus } from "@/lib/contracts/enums";
import { requireAuth } from "@/server/auth/guard";
import { AppError, handleRouteError, ok } from "@/server/http/response";
import { recordAudit } from "@/server/modules/audit/audit.service";

const VerifySchema = z.object({
  status: z.enum([SupplierStatus.VERIFIED, SupplierStatus.SUSPENDED]).default(SupplierStatus.VERIFIED),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(req, "suppliers:manage");
    const { id } = await context.params;
    const raw = await req.json().catch(() => ({}));
    const { status } = VerifySchema.parse(raw);

    const [sup] = await db
      .select()
      .from(suppliers)
      .where(and(eq(suppliers.tenantId, session.tenantId), eq(suppliers.id, id)));

    if (!sup) {
      throw new AppError(404, "NOT_FOUND", "Supplier not found");
    }

    await db.update(suppliers).set({ status }).where(eq(suppliers.id, id));
    await recordAudit({
      tenantId: session.tenantId,
      actorId: session.id,
      actorEmail: session.email,
      action: "SUPPLIER_STATUS_UPDATED",
      entityType: "SUPPLIER",
      entityId: id,
      metadata: { status },
    });

    return ok({ id, status });
  } catch (err) {
    return handleRouteError(err);
  }
}
