import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/server/auth/guard";
import {
  listNotifications,
  markNotificationRead,
} from "@/server/modules/notifications/notification.service";
import { handleRouteError, ok } from "@/server/http/response";

const MarkReadSchema = z.object({
  id: z.string().min(1),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req);
    const items = await listNotifications(session.tenantId);
    return ok(items);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth(req);
    const { id } = MarkReadSchema.parse(await req.json());
    await markNotificationRead(session.tenantId, id);
    return ok({ id, isRead: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
