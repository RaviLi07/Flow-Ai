import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { categories } from "@/server/db/schema";
import { requireAuth } from "@/server/auth/guard";
import { handleRouteError, ok } from "@/server/http/response";
import { makeId } from "@/server/modules/shared/doc-number";

const CreateCategorySchema = z.object({
  code: z.string().trim().min(2).max(16).toUpperCase(),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(250).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req);
    const rows = await db
      .select()
      .from(categories)
      .where(eq(categories.tenantId, session.tenantId));
    return ok(rows);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(req, "settings:manage");
    const body = CreateCategorySchema.parse(await req.json());
    const id = makeId("cat");
    await db.insert(categories).values({
      id,
      tenantId: session.tenantId,
      code: body.code,
      name: body.name,
      description: body.description ?? null,
    });
    return ok({ id, ...body }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
