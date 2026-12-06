import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { supplierDocuments, suppliers } from "@/server/db/schema";
import { requireAuth } from "@/server/auth/guard";
import { AppError, handleRouteError, ok } from "@/server/http/response";
import { makeId } from "@/server/modules/shared/doc-number";

const AddDocSchema = z.object({
  docType: z.string().trim().min(2).max(80),
  fileName: z.string().trim().min(2).max(160),
  verified: z.boolean().default(false),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(req, "suppliers:manage");
    const { id } = await context.params;
    const body = AddDocSchema.parse(await req.json());

    const [sup] = await db
      .select()
      .from(suppliers)
      .where(and(eq(suppliers.tenantId, session.tenantId), eq(suppliers.id, id)));
    if (!sup) throw new AppError(404, "NOT_FOUND", "Supplier not found");

    const docId = makeId("sdoc");
    await db.insert(supplierDocuments).values({
      id: docId,
      tenantId: session.tenantId,
      supplierId: id,
      docType: body.docType,
      fileName: body.fileName,
      verified: body.verified,
    });
    return ok({ id: docId, supplierId: id, ...body }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
