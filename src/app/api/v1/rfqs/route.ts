import { NextRequest } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import {
  quotations,
  rfqItems,
  rfqs,
  rfqSuppliers,
  suppliers,
} from "@/server/db/schema";
import { RfqStatus } from "@/lib/contracts/enums";
import { roundMoney } from "@/lib/decimal";
import { requireAuth } from "@/server/auth/guard";
import { handleRouteError, ok } from "@/server/http/response";
import { makeDocNumber, makeId } from "@/server/modules/shared/doc-number";
import { recordAudit } from "@/server/modules/audit/audit.service";

const CreateRfqSchema = z.object({
  title: z.string().trim().min(3).max(160),
  requisitionId: z.string().nullable().optional(),
  deadline: z.string().optional(),
  supplierIds: z.array(z.string()).default([]),
  items: z
    .array(
      z.object({
        productId: z.string().nullable().optional(),
        description: z.string().trim().min(2).max(200),
        quantity: z.number().positive(),
        unit: z.string().default("EA"),
        targetUnitPrice: z.number().nonnegative().default(0),
      })
    )
    .min(1),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req, "rfqs:read");
    const [rfqRows, itemRows, inviteRows, quoteRows, supRows] = await Promise.all([
      db
        .select()
        .from(rfqs)
        .where(eq(rfqs.tenantId, session.tenantId))
        .orderBy(desc(rfqs.createdAt)),
      db.select().from(rfqItems).where(eq(rfqItems.tenantId, session.tenantId)),
      db.select().from(rfqSuppliers).where(eq(rfqSuppliers.tenantId, session.tenantId)),
      db.select().from(quotations).where(eq(quotations.tenantId, session.tenantId)),
      db.select().from(suppliers).where(eq(suppliers.tenantId, session.tenantId)),
    ]);

    const supMap = new Map(supRows.map((s) => [s.id, s.name]));

    return ok(
      rfqRows.map((r) => ({
        ...r,
        items: itemRows.filter((i) => i.rfqId === r.id),
        invitedSuppliers: inviteRows
          .filter((inv) => inv.rfqId === r.id)
          .map((inv) => ({
            supplierId: inv.supplierId,
            supplierName: supMap.get(inv.supplierId) || inv.supplierId,
          })),
        quotationCount: quoteRows.filter((q) => q.rfqId === r.id).length,
      }))
    );
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(req, "rfqs:manage");
    const body = CreateRfqSchema.parse(await req.json());
    const existing = await db
      .select({ id: rfqs.id })
      .from(rfqs)
      .where(eq(rfqs.tenantId, session.tenantId));

    const rfqId = makeId("rfq");
    const rfqNumber = makeDocNumber("RFQ", existing.length + 1);

    await db.insert(rfqs).values({
      id: rfqId,
      tenantId: session.tenantId,
      rfqNumber,
      title: body.title,
      requisitionId: body.requisitionId ?? null,
      deadline: body.deadline ?? null,
      status: RfqStatus.DRAFT,
      createdBy: session.id,
    });

    await db.insert(rfqItems).values(
      body.items.map((item) => ({
        id: makeId("rfqi"),
        tenantId: session.tenantId,
        rfqId,
        productId: item.productId ?? null,
        description: item.description,
        quantity: roundMoney(item.quantity),
        unit: item.unit,
        targetUnitPrice: roundMoney(item.targetUnitPrice),
      }))
    );

    if (body.supplierIds.length > 0) {
      await db.insert(rfqSuppliers).values(
        body.supplierIds.map((supplierId) => ({
          id: makeId("rfqs"),
          tenantId: session.tenantId,
          rfqId,
          supplierId,
        }))
      );
    }

    await recordAudit({
      tenantId: session.tenantId,
      actorId: session.id,
      actorEmail: session.email,
      action: "RFQ_CREATED",
      entityType: "RFQ",
      entityId: rfqId,
      metadata: { rfqNumber },
    });

    return ok({ id: rfqId, rfqNumber, status: RfqStatus.DRAFT }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
