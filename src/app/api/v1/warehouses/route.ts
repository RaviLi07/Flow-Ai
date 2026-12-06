import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { warehouses } from "@/server/db/schema";
import { requireAuth } from "@/server/auth/guard";
import { handleRouteError, ok } from "@/server/http/response";
import { makeId } from "@/server/modules/shared/doc-number";

const CreateWarehouseSchema = z.object({
  code: z.string().trim().min(2).max(20).toUpperCase(),
  name: z.string().trim().min(2).max(100),
  location: z.string().trim().min(2).max(120),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req);
    const rows = await db
      .select()
      .from(warehouses)
      .where(eq(warehouses.tenantId, session.tenantId));
    return ok(rows);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(req, "inventory:manage");
    const body = CreateWarehouseSchema.parse(await req.json());
    const id = makeId("wh");
    await db.insert(warehouses).values({
      id,
      tenantId: session.tenantId,
      code: body.code,
      name: body.name,
      location: body.location,
      isActive: true,
    });
    return ok({ id, ...body }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
