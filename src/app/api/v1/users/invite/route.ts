import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/server/db/client";
import { userInvitations } from "@/server/db/schema";
import { Role } from "@/lib/contracts/enums";
import { requireAuth } from "@/server/auth/guard";
import { handleRouteError, ok } from "@/server/http/response";
import { makeId } from "@/server/modules/shared/doc-number";
import { recordAudit } from "@/server/modules/audit/audit.service";

const InviteSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  role: z.nativeEnum(Role),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(req, "users:manage");
    const body = InviteSchema.parse(await req.json());

    const id = makeId("invt");
    const token = crypto.randomBytes(20).toString("hex");
    await db.insert(userInvitations).values({
      id,
      tenantId: session.tenantId,
      email: body.email,
      role: body.role,
      token,
      invitedBy: session.id,
      expiresAt: new Date(Date.now() + 7 * 86400_000),
    });

    await recordAudit({
      tenantId: session.tenantId,
      actorId: session.id,
      actorEmail: session.email,
      action: "USER_INVITED",
      entityType: "INVITATION",
      entityId: id,
      metadata: { email: body.email, role: body.role },
    });

    return ok({ id, email: body.email, role: body.role }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
