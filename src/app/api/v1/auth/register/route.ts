import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { ensureDatabaseReady } from "@/server/db/migrate";
import { DEFAULT_TENANT_ID } from "@/server/db/seed";
import { departments, tenants, users } from "@/server/db/schema";
import { Role } from "@/lib/contracts/enums";
import { hashPassword } from "@/server/auth/password";
import { attachSessionCookie, signSessionToken } from "@/server/auth/session";
import { checkRateLimit } from "@/server/auth/rate-limit";
import { AppError, handleRouteError, ok } from "@/server/http/response";
import { makeId } from "@/server/modules/shared/doc-number";
import { recordAudit } from "@/server/modules/audit/audit.service";

const RegisterSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
  companyName: z.string().trim().min(2).max(120).optional(),
  role: z.nativeEnum(Role).optional(),
  joinDefaultWorkspace: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseReady();
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`register:${ip}`, 30, 60_000);
    if (!rl.allowed) {
      throw new AppError(429, "RATE_LIMITED", "Too many registration attempts");
    }

    const body = RegisterSchema.parse(await req.json());
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, body.email))
      .limit(1);

    if (existing.length > 0) {
      throw new AppError(409, "EMAIL_EXISTS", "An account with this email already exists");
    }

    let tenantId = DEFAULT_TENANT_ID;
    let tenantName = "Meridian Industrial Manufacturing";
    let assignedRole = body.role || Role.TENANT_ADMIN;

    if (body.companyName && !body.joinDefaultWorkspace) {
      tenantId = makeId("ten");
      tenantName = body.companyName;
      const slug = `${body.companyName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${tenantId.slice(-4)}`;
      await db.insert(tenants).values({
        id: tenantId,
        name: tenantName,
        slug,
        currency: "USD",
        plan: "ENTERPRISE",
        status: "ACTIVE",
      });
      await db.insert(departments).values({
        id: makeId("dept"),
        tenantId,
        code: "OPS",
        name: "General Operations",
        costCenter: "CC-100",
      });
      assignedRole = Role.TENANT_ADMIN;
    } else {
      const [defaultTen] = await db
        .select()
        .from(tenants)
        .where(eq(tenants.id, DEFAULT_TENANT_ID))
        .limit(1);
      tenantName = defaultTen?.name || tenantName;
      // Only allow non-SUPER_ADMIN self-registration on shared workspace unless first user
      const anyUsers = await db.select({ id: users.id }).from(users).limit(1);
      if (anyUsers.length === 0) {
        assignedRole = Role.SUPER_ADMIN;
      } else if (assignedRole === Role.SUPER_ADMIN) {
        assignedRole = Role.PROCUREMENT_MANAGER;
      }
    }

    const userId = makeId("usr");
    const passwordHash = await hashPassword(body.password);

    await db.insert(users).values({
      id: userId,
      tenantId,
      email: body.email,
      fullName: body.fullName,
      passwordHash,
      role: assignedRole,
      status: "ACTIVE",
    });

    const sessionUser = {
      id: userId,
      tenantId,
      tenantName,
      email: body.email,
      fullName: body.fullName,
      role: assignedRole,
      departmentId: null,
      supplierId: null,
    };

    const token = await signSessionToken(sessionUser);
    await recordAudit({
      tenantId,
      actorId: userId,
      actorEmail: body.email,
      action: "USER_REGISTERED",
      entityType: "USER",
      entityId: userId,
      metadata: { role: assignedRole },
    });

    const res = ok({ user: sessionUser, token }, 201);
    attachSessionCookie(res, token);
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
