import { NextRequest } from "next/server";
import { requireAuth } from "@/server/auth/guard";
import { getAnalyticsOverview } from "@/server/modules/analytics/analytics.service";
import { handleRouteError, ok } from "@/server/http/response";

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req, "analytics:read");
    const overview = await getAnalyticsOverview(session.tenantId);
    return ok(overview);
  } catch (err) {
    return handleRouteError(err);
  }
}
