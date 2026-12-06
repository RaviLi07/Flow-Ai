import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { ensureDatabaseReady } from "@/server/db/migrate";
import { tenants, users } from "@/server/db/schema";
import { Role } from "@/lib/contracts/enums";
import { verifyPassword } from "@/server/auth/password";
import { attachSessionCookie, signSessionToken } from "@/server/auth/session";
import { checkRateLimit } from "@/server/auth/rate-limit";
import { AppError, handleRouteError, ok } from "@/server/http/response";
import { recordAudit } from "@/server/modules/audit/audit.service";

const LoginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseReady();
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`login:${ip}`, 40, 60_000);
    if (!rl.allowed) {
      throw new AppError(429, "RATE_LIMITED", "Too many sign-in attempts. Try again shortly.");
    }

    const body = LoginSchema.parse(await req.json());
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, body.email))
      .limit(1);

    if (!user) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }

    const valid = await verifyPassword(body.password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }

    const [tenant] = await db
      .select()
      .from(tenants)
      .where(eq(tenants.id, user.tenantId))
      .limit(1);

    const sessionUser = {
      id: user.id,
      tenantId: user.tenantId,
      tenantName: tenant?.name || "Workspace",
      email: user.email,
      fullName: user.fullName,
      role: user.role as Role,
      departmentId: user.departmentId,
      supplierId: user.supplierId,
    };

    const token = await signSessionToken(sessionUser);
    await recordAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      actorEmail: user.email,
      action: "USER_LOGIN",
      entityType: "USER",
      entityId: user.id,
    });

    const res = ok({ user: sessionUser, token });
    attachSessionCookie(res, token);
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
