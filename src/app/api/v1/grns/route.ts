import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/server/auth/guard";
import { createGrn, listGrns } from "@/server/modules/grns/grn.service";
import { handleRouteError, ok } from "@/server/http/response";

const CreateGrnSchema = z.object({
  purchaseOrderId: z.string().min(1),
  warehouseId: z.string().min(1),
  deliveryNoteRef: z.string().max(80).optional(),
  notes: z.string().max(400).optional(),
  items: z
    .array(
      z.object({
        purchaseOrderItemId: z.string().optional(),
        productId: z.string().nullable().optional(),
        description: z.string().min(2),
        quantityReceived: z.number().positive(),
        quantityRejected: z.number().nonnegative().default(0),
      })
    )
    .min(1),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req, "inventory:read");
    const rows = await listGrns(session.tenantId);
    return ok(rows);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(req, "grn:manage");
    const body = CreateGrnSchema.parse(await req.json());
    const created = await createGrn(session, body);
    return ok(created, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
