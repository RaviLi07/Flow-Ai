import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { approvalWorkflows } from "@/server/db/schema";
import { Role } from "@/lib/contracts/enums";
import { roundMoney } from "@/lib/decimal";
import { requireAuth } from "@/server/auth/guard";
import { handleRouteError, ok } from "@/server/http/response";
import { makeId } from "@/server/modules/shared/doc-number";

const CreateWorkflowSchema = z.object({
  name: z.string().trim().min(3).max(120),
  minAmount: z.number().nonnegative(),
  maxAmount: z.number().positive().nullable().optional(),
  approverRoles: z.array(z.nativeEnum(Role)).min(1),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req);
    const rows = await db
      .select()
      .from(approvalWorkflows)
      .where(eq(approvalWorkflows.tenantId, session.tenantId));
    return ok(rows);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(req, "settings:manage");
    const body = CreateWorkflowSchema.parse(await req.json());
    const id = makeId("wf");
    await db.insert(approvalWorkflows).values({
      id,
      tenantId: session.tenantId,
      name: body.name,
      entityType: "REQUISITION",
      minAmount: roundMoney(body.minAmount),
      maxAmount: body.maxAmount ? roundMoney(body.maxAmount) : null,
      approverRoles: body.approverRoles,
      isActive: true,
    });
    return ok({ id, ...body }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
