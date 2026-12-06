import { NextRequest } from "next/server";
import { requireAuth } from "@/server/auth/guard";
import { listAuditLogs } from "@/server/modules/audit/audit.service";
import { handleRouteError, ok } from "@/server/http/response";

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req, "audit:read");
    const logs = await listAuditLogs(session.tenantId, 120);
    return ok(logs);
  } catch (err) {
    return handleRouteError(err);
  }
}
