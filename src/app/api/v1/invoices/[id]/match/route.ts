import { NextRequest } from "next/server";
import { requireAuth } from "@/server/auth/guard";
import { runThreeWayMatch } from "@/server/modules/invoices/three-way-match.service";
import { handleRouteError, ok } from "@/server/http/response";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(req, "invoices:manage");
    const { id } = await context.params;
    const result = await runThreeWayMatch(session, id);
    return ok(result);
  } catch (err) {
    return handleRouteError(err);
  }
}
