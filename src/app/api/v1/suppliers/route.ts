import { NextRequest } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { supplierDocuments, suppliers } from "@/server/db/schema";
import { SupplierStatus } from "@/lib/contracts/enums";
import { requireAuth } from "@/server/auth/guard";
import { handleRouteError, ok } from "@/server/http/response";
import { makeId } from "@/server/modules/shared/doc-number";
import { recordAudit } from "@/server/modules/audit/audit.service";

const CreateSupplierSchema = z.object({
  name: z.string().trim().min(2).max(140),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().max(40).optional(),
  category: z.string().trim().default("General"),
  taxId: z.string().trim().max(40).optional(),
  paymentTerms: z.string().trim().default("NET30"),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req, "suppliers:read");
    const [supRows, docRows] = await Promise.all([
      db
        .select()
        .from(suppliers)
        .where(eq(suppliers.tenantId, session.tenantId))
        .orderBy(desc(suppliers.createdAt)),
      db
        .select()
        .from(supplierDocuments)
        .where(eq(supplierDocuments.tenantId, session.tenantId)),
    ]);

    return ok(
      supRows.map((s) => ({
        ...s,
        documents: docRows.filter((d) => d.supplierId === s.id),
      }))
    );
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(req, "suppliers:manage");
    const body = CreateSupplierSchema.parse(await req.json());
    const existing = await db
      .select({ id: suppliers.id })
      .from(suppliers)
      .where(eq(suppliers.tenantId, session.tenantId));

    const id = makeId("sup");
    const code = `SUP-${String(existing.length + 1).padStart(3, "0")}`;

    await db.insert(suppliers).values({
      id,
      tenantId: session.tenantId,
      code,
      name: body.name,
      email: body.email,
      phone: body.phone ?? null,
      category: body.category,
      taxId: body.taxId ?? null,
      paymentTerms: body.paymentTerms,
      rating: "4.00",
      status: SupplierStatus.PENDING,
    });

    await recordAudit({
      tenantId: session.tenantId,
      actorId: session.id,
      actorEmail: session.email,
      action: "SUPPLIER_CREATED",
      entityType: "SUPPLIER",
      entityId: id,
      metadata: { code, name: body.name },
    });

    return ok({ id, code, status: SupplierStatus.PENDING, ...body }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
