import { NextRequest } from "next/server";
import { requireAuth } from "@/server/auth/guard";
import { postGrn } from "@/server/modules/grns/grn.service";
import { handleRouteError, ok } from "@/server/http/response";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(req, "grn:manage");
    const { id } = await context.params;
    const result = await postGrn(session, id);
    return ok(result);
  } catch (err) {
    return handleRouteError(err);
  }
}
