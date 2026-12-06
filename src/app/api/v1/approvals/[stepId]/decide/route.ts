import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/server/auth/guard";
import { decideApprovalStep } from "@/server/modules/requisitions/requisition.service";
import { handleRouteError, ok } from "@/server/http/response";

const DecideSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  comment: z.string().trim().max(400).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ stepId: string }> }
) {
  try {
    const session = await requireAuth(req, "approvals:decide");
    const { stepId } = await context.params;
    const body = DecideSchema.parse(await req.json());
    const result = await decideApprovalStep(session, stepId, body.decision, body.comment);
    return ok(result);
  } catch (err) {
    return handleRouteError(err);
  }
}
