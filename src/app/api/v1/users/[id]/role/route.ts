import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { Role } from "@/lib/contracts/enums";
import { requireAuth } from "@/server/auth/guard";
import { AppError, handleRouteError, ok } from "@/server/http/response";
import { recordAudit } from "@/server/modules/audit/audit.service";

const UpdateRoleSchema = z.object({
  role: z.nativeEnum(Role),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(req, "users:manage");
    const { id } = await context.params;
    const { role } = UpdateRoleSchema.parse(await req.json());

    if (role === Role.SUPER_ADMIN && session.role !== Role.SUPER_ADMIN) {
      throw new AppError(403, "FORBIDDEN", "Only Super Admin can assign Super Admin role");
    }

    const [target] = await db
      .select()
      .from(users)
      .where(and(eq(users.tenantId, session.tenantId), eq(users.id, id)));

    if (!target) {
      throw new AppError(404, "NOT_FOUND", "User not found in tenant");
    }

    await db.update(users).set({ role }).where(eq(users.id, id));
    await recordAudit({
      tenantId: session.tenantId,
      actorId: session.id,
      actorEmail: session.email,
      action: "USER_ROLE_UPDATED",
      entityType: "USER",
      entityId: id,
      metadata: { previousRole: target.role, newRole: role },
    });

    return ok({ id, role });
  } catch (err) {
    return handleRouteError(err);
  }
}
