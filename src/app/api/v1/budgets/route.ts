import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { budgets, departments } from "@/server/db/schema";
import { roundMoney } from "@/lib/decimal";
import { requireAuth } from "@/server/auth/guard";
import { handleRouteError, ok } from "@/server/http/response";
import { makeId } from "@/server/modules/shared/doc-number";

const CreateBudgetSchema = z.object({
  departmentId: z.string().min(1),
  fiscalYear: z.number().int().min(2020).max(2040),
  allocatedAmount: z.number().positive(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req);
    const [budgetRows, deptRows] = await Promise.all([
      db.select().from(budgets).where(eq(budgets.tenantId, session.tenantId)),
      db.select().from(departments).where(eq(departments.tenantId, session.tenantId)),
    ]);
    const deptMap = new Map(deptRows.map((d) => [d.id, d]));
    return ok(
      budgetRows.map((b) => ({
        ...b,
        departmentName: deptMap.get(b.departmentId)?.name || b.departmentId,
      }))
    );
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(req, "settings:manage");
    const body = CreateBudgetSchema.parse(await req.json());
    const id = makeId("bud");
    await db.insert(budgets).values({
      id,
      tenantId: session.tenantId,
      departmentId: body.departmentId,
      fiscalYear: body.fiscalYear,
      allocatedAmount: roundMoney(body.allocatedAmount),
      committedAmount: "0.00",
      spentAmount: "0.00",
    });
    return ok({ id, ...body }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
