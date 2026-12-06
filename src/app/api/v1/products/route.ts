import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { products } from "@/server/db/schema";
import { roundMoney } from "@/lib/decimal";
import { requireAuth } from "@/server/auth/guard";
import { handleRouteError, ok } from "@/server/http/response";
import { makeId } from "@/server/modules/shared/doc-number";

const CreateProductSchema = z.object({
  sku: z.string().trim().min(2).max(40).toUpperCase(),
  name: z.string().trim().min(2).max(140),
  categoryId: z.string().optional(),
  unit: z.string().trim().min(1).max(16).default("EA"),
  standardPrice: z.number().nonnegative(),
  reorderPoint: z.number().int().nonnegative().default(10),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req);
    const rows = await db
      .select()
      .from(products)
      .where(eq(products.tenantId, session.tenantId));
    return ok(rows);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(req, "inventory:manage");
    const body = CreateProductSchema.parse(await req.json());
    const id = makeId("prod");
    await db.insert(products).values({
      id,
      tenantId: session.tenantId,
      sku: body.sku,
      name: body.name,
      categoryId: body.categoryId ?? null,
      unit: body.unit,
      standardPrice: roundMoney(body.standardPrice),
      reorderPoint: body.reorderPoint,
    });
    return ok({ id, ...body }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
