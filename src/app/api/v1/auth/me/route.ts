import { NextRequest } from "next/server";
import { requireAuth } from "@/server/auth/guard";
import { handleRouteError, ok } from "@/server/http/response";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    return ok({ user });
  } catch (err) {
    return handleRouteError(err);
  }
}
