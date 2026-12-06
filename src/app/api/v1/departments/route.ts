import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { departments } from "@/server/db/schema";
import { requireAuth } from "@/server/auth/guard";
import { handleRouteError, ok } from "@/server/http/response";
import { makeId } from "@/server/modules/shared/doc-number";

const CreateDeptSchema = z.object({
  code: z.string().trim().min(2).max(16).toUpperCase(),
  name: z.string().trim().min(2).max(100),
  costCenter: z.string().trim().max(32).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req);
    const rows = await db
      .select()
      .from(departments)
      .where(eq(departments.tenantId, session.tenantId));
    return ok(rows);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(req, "settings:manage");
    const body = CreateDeptSchema.parse(await req.json());
    const id = makeId("dept");
    await db.insert(departments).values({
      id,
      tenantId: session.tenantId,
      code: body.code,
      name: body.name,
      costCenter: body.costCenter ?? null,
    });
    return ok({ id, ...body }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
