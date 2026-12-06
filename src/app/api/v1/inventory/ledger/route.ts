import { NextRequest } from "next/server";
import { requireAuth } from "@/server/auth/guard";
import { listInventoryLedger } from "@/server/modules/inventory/inventory.service";
import { handleRouteError, ok } from "@/server/http/response";

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req, "inventory:read");
    const rows = await listInventoryLedger(session.tenantId);
    return ok(rows);
  } catch (err) {
    return handleRouteError(err);
  }
}
