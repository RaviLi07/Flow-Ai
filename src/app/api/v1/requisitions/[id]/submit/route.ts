import { NextRequest } from "next/server";
import { requireAuth } from "@/server/auth/guard";
import { submitRequisition } from "@/server/modules/requisitions/requisition.service";
import { handleRouteError, ok } from "@/server/http/response";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(req, "requisitions:write");
    const { id } = await context.params;
    const result = await submitRequisition(session, id);
    return ok(result);
  } catch (err) {
    return handleRouteError(err);
  }
}
