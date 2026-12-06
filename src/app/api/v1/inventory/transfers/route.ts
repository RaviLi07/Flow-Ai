import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/server/auth/guard";
import { executeStockTransfer } from "@/server/modules/inventory/inventory.service";
import { handleRouteError, ok } from "@/server/http/response";

const TransferSchema = z.object({
  fromWarehouseId: z.string().min(1),
  toWarehouseId: z.string().min(1),
  productId: z.string().min(1),
  quantity: z.number().positive(),
  notes: z.string().max(240).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(req, "inventory:manage");
    const body = TransferSchema.parse(await req.json());
    const result = await executeStockTransfer(session, body);
    return ok(result, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
