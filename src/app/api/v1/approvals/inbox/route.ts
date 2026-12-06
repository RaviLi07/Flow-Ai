import { NextRequest } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { approvalSteps, requisitions } from "@/server/db/schema";
import { ApprovalStatus, Role } from "@/lib/contracts/enums";
import { requireAuth } from "@/server/auth/guard";
import { handleRouteError, ok } from "@/server/http/response";

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req, "approvals:decide");
    const [steps, prs] = await Promise.all([
      db
        .select()
        .from(approvalSteps)
        .where(
          and(
            eq(approvalSteps.tenantId, session.tenantId),
            eq(approvalSteps.status, ApprovalStatus.PENDING)
          )
        )
        .orderBy(asc(approvalSteps.stepOrder)),
      db
        .select()
        .from(requisitions)
        .where(eq(requisitions.tenantId, session.tenantId)),
    ]);

    const prMap = new Map(prs.map((p) => [p.id, p]));
    const isAdmin =
      session.role === Role.SUPER_ADMIN || session.role === Role.TENANT_ADMIN;

    const visible = steps
      .filter((s) => isAdmin || s.requiredRole === session.role)
      .map((s) => {
        const pr = prMap.get(s.entityId);
        return {
          ...s,
          documentNumber: pr?.prNumber || s.entityId,
          title: pr?.title || "Requisition",
          totalAmount: pr?.totalAmount || "0.00",
          priority: pr?.priority || "MEDIUM",
        };
      });

    return ok(visible);
  } catch (err) {
    return handleRouteError(err);
  }
}
