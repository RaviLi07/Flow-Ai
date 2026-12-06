import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/server/auth/guard";
import {
  createRequisition,
  listRequisitions,
} from "@/server/modules/requisitions/requisition.service";
import { handleRouteError, ok } from "@/server/http/response";

const CreatePrSchema = z.object({
  title: z.string().trim().min(3).max(160),
  justification: z.string().trim().max(500).optional(),
  departmentId: z.string().min(1),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  neededBy: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().nullable().optional(),
        description: z.string().trim().min(2).max(200),
        quantity: z.number().positive(),
        unit: z.string().trim().default("EA"),
        estimatedUnitPrice: z.number().nonnegative(),
      })
    )
    .min(1),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req, "requisitions:read");
    const rows = await listRequisitions(session.tenantId);
    return ok(rows);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(req, "requisitions:write");
    const body = CreatePrSchema.parse(await req.json());
    const created = await createRequisition(session, body);
    return ok(created, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
