import { NextRequest } from "next/server";
import { requireAuth } from "@/server/auth/guard";
import { getReorderAlerts } from "@/server/modules/inventory/inventory.service";
import { handleRouteError, ok } from "@/server/http/response";

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req, "inventory:read");
    const alerts = await getReorderAlerts(session.tenantId);
    return ok(alerts);
  } catch (err) {
    return handleRouteError(err);
  }
}
