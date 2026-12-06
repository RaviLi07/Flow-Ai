import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { requireAuth } from "@/server/auth/guard";
import { handleRouteError, ok } from "@/server/http/response";

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req, "users:read");
    const rows = await db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        role: users.role,
        departmentId: users.departmentId,
        status: users.status,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.tenantId, session.tenantId));

    return ok(rows);
  } catch (err) {
    return handleRouteError(err);
  }
}
