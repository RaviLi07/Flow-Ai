import { NextRequest } from "next/server";
import { requireAuth } from "@/server/auth/guard";
import { compareRfqQuotations } from "@/server/modules/comparison/comparison.service";
import { handleRouteError, ok } from "@/server/http/response";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(req, "rfqs:read");
    const { id } = await context.params;
    const comparison = await compareRfqQuotations(session.tenantId, id);
    return ok(comparison);
  } catch (err) {
    return handleRouteError(err);
  }
}
