import { NextRequest } from "next/server";
import { db } from "@/server/db/client";
import { roles } from "@/server/db/schema";
import { requireAuth } from "@/server/auth/guard";
import { handleRouteError, ok } from "@/server/http/response";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const rows = await db.select().from(roles);
    return ok(rows);
  } catch (err) {
    return handleRouteError(err);
  }
}
