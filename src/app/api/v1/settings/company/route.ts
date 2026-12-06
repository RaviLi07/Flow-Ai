import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { tenants } from "@/server/db/schema";
import { requireAuth } from "@/server/auth/guard";
import { handleRouteError, ok } from "@/server/http/response";
import { recordAudit } from "@/server/modules/audit/audit.service";

const UpdateCompanySchema = z.object({
  name: z.string().trim().min(2).max(140),
  currency: z.string().trim().length(3).toUpperCase(),
  taxId: z.string().trim().max(40).optional(),
  address: z.string().trim().max(240).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req);
    const [tenant] = await db
      .select()
      .from(tenants)
      .where(eq(tenants.id, session.tenantId))
      .limit(1);
    return ok(tenant || null);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth(req, "settings:manage");
    const body = UpdateCompanySchema.parse(await req.json());
    await db
      .update(tenants)
      .set({
        name: body.name,
        currency: body.currency,
        taxId: body.taxId ?? null,
        address: body.address ?? null,
      })
      .where(eq(tenants.id, session.tenantId));

    await recordAudit({
      tenantId: session.tenantId,
      actorId: session.id,
      actorEmail: session.email,
      action: "COMPANY_SETTINGS_UPDATED",
      entityType: "TENANT",
      entityId: session.tenantId,
    });

    return ok({ id: session.tenantId, ...body });
  } catch (err) {
    return handleRouteError(err);
  }
}
