import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { ensureDatabaseReady } from "@/server/db/migrate";
import { DEFAULT_TENANT_ID } from "@/server/db/seed";
import { tenants, users } from "@/server/db/schema";
import { Role } from "@/lib/contracts/enums";
import { hashPassword } from "@/server/auth/password";
import { attachSessionCookie, signSessionToken } from "@/server/auth/session";
import { AppError, handleRouteError, ok } from "@/server/http/response";
import { makeId } from "@/server/modules/shared/doc-number";
import { recordAudit } from "@/server/modules/audit/audit.service";

const BootstrapSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
});

export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseReady();
    const existing = await db.select({ id: users.id }).from(users).limit(1);
    if (existing.length > 0) {
      throw new AppError(
        409,
        "ALREADY_BOOTSTRAPPED",
        "Workspace admin is already configured. Please sign in or register."
      );
    }

    const body = BootstrapSchema.parse(await req.json());
    const [tenant] = await db
      .select()
      .from(tenants)
      .where(eq(tenants.id, DEFAULT_TENANT_ID))
      .limit(1);

    const userId = makeId("usr");
    const passwordHash = await hashPassword(body.password);

    await db.insert(users).values({
      id: userId,
      tenantId: DEFAULT_TENANT_ID,
      email: body.email,
      fullName: body.fullName,
      passwordHash,
      role: Role.SUPER_ADMIN,
      departmentId: "dept-ops",
      status: "ACTIVE",
    });

    const sessionUser = {
      id: userId,
      tenantId: DEFAULT_TENANT_ID,
      tenantName: tenant?.name || "Meridian Industrial Manufacturing",
      email: body.email,
      fullName: body.fullName,
      role: Role.SUPER_ADMIN,
      departmentId: "dept-ops",
      supplierId: null,
    };

    const token = await signSessionToken(sessionUser);
    await recordAudit({
      tenantId: DEFAULT_TENANT_ID,
      actorId: userId,
      actorEmail: body.email,
      action: "ADMIN_BOOTSTRAPPED",
      entityType: "USER",
      entityId: userId,
    });

    const res = ok({ user: sessionUser, token }, 201);
    attachSessionCookie(res, token);
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
