import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/server/db/client";
import { tenants } from "@/server/db/schema";
import { requireAuth } from "@/server/auth/guard";
import { handleRouteError, ok } from "@/server/http/response";
import { makeId } from "@/server/modules/shared/doc-number";

const CreateTenantSchema = z.object({
  name: z.string().trim().min(2).max(140),
  currency: z.string().trim().length(3).default("USD"),
  plan: z.enum(["STARTER", "GROWTH", "ENTERPRISE"]).default("ENTERPRISE"),
});

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req, "platform:manage");
    const rows = await db.select().from(tenants);
    return ok(rows);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAuth(req, "platform:manage");
    const body = CreateTenantSchema.parse(await req.json());
    const id = makeId("ten");
    const slug = `${body.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${id.slice(-4)}`;
    await db.insert(tenants).values({
      id,
      name: body.name,
      slug,
      currency: body.currency,
      plan: body.plan,
      status: "ACTIVE",
    });
    return ok({ id, slug, ...body, status: "ACTIVE" }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
