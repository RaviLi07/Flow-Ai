import { eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { ensureDatabaseReady } from "@/server/db/migrate";
import { DEFAULT_TENANT_ID } from "@/server/db/seed";
import { tenants, users } from "@/server/db/schema";
import { ok, handleRouteError } from "@/server/http/response";

export async function GET() {
  try {
    await ensureDatabaseReady();
    const [existingUsers, defaultTenant] = await Promise.all([
      db.select({ id: users.id }).from(users).limit(1),
      db.select().from(tenants).where(eq(tenants.id, DEFAULT_TENANT_ID)).limit(1),
    ]);

    return ok({
      needsAdminBootstrap: existingUsers.length === 0,
      defaultWorkspaceName: defaultTenant[0]?.name || "Meridian Industrial Manufacturing",
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
